// Transferência de itens por QR Code. MESMO FORMATO do app Android
// (mercado-scanner/src/utils/qrTransfer.ts): {app:'ms', v:1, p, t, i:[tuplas]}.
// Tupla: [uuid, nome, marca, preço, quantidade, miniaturaBase64?, categoria?]
import { inferCategoryFromName } from '../types/compras'

const MAX_QR_CHARS = 1950

type CompactItemTuple = [string, string, string, number, number, string?, string?]

interface CompactQrPayload {
  app: 'ms'
  v: 1
  p: number
  t: number
  i: CompactItemTuple[]
}

export interface TransferItem {
  uuid: string
  productName: string
  brand: string
  category: string
  price: number
  quantity: number
  /** Só na leitura: miniatura que veio do app (data:image/jpeg;base64,...). */
  imageUri?: string | null
}

export interface QrPage {
  page: number
  totalPages: number
  itemCount: number
  payload: string
}

export interface DecodedQrResult {
  page: number
  totalPages: number
  items: TransferItem[]
}

function toTuple(item: TransferItem): CompactItemTuple {
  // A web não manda miniatura (os recortes são grandes demais para o QR).
  return [
    item.uuid,
    item.productName.trim().slice(0, 80),
    item.brand.trim().slice(0, 40),
    Math.round(item.price * 100) / 100,
    Math.max(0.001, Math.round(item.quantity * 1000) / 1000),
    '',
    item.category || inferCategoryFromName(item.productName),
  ]
}

export function encodeItemsToQrPages(items: TransferItem[]): QrPage[] {
  if (items.length === 0) return []
  const chunks: CompactItemTuple[][] = []
  let current: CompactItemTuple[] = []
  for (const item of items) {
    const tuple = toTuple(item)
    const candidate = [...current, tuple]
    const probe: CompactQrPayload = { app: 'ms', v: 1, p: 99, t: 99, i: candidate }
    if (current.length > 0 && JSON.stringify(probe).length > MAX_QR_CHARS) {
      chunks.push(current)
      current = [tuple]
    } else {
      current = candidate
    }
  }
  if (current.length > 0) chunks.push(current)
  const totalPages = chunks.length
  return chunks.map((chunk, idx) => ({
    page: idx + 1,
    totalPages,
    itemCount: chunk.length,
    payload: JSON.stringify({ app: 'ms', v: 1, p: idx + 1, t: totalPages, i: chunk } satisfies CompactQrPayload),
  }))
}

export function decodeQrPayload(raw: string): DecodedQrResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error('Este QR Code não é de uma lista do SWR Compras.')
  }
  const payload = parsed as CompactQrPayload
  if (!payload || typeof payload !== 'object' || payload.app !== 'ms' || payload.v !== 1 || !Array.isArray(payload.i)) {
    throw new Error('QR Code incompatível. Leia um QR gerado pelo SWR Compras (app ou web).')
  }
  const items: TransferItem[] = []
  for (const entry of payload.i) {
    if (!Array.isArray(entry) || entry.length < 5) continue
    const [uuid, productName, brand, price, quantity, thumb, category] = entry
    if (typeof productName !== 'string' || !productName.trim()) continue
    items.push({
      uuid: typeof uuid === 'string' && uuid.trim() ? uuid.trim() : `${Date.now()}-${items.length}`,
      productName: productName.trim(),
      brand: typeof brand === 'string' ? brand.trim() : '',
      category: typeof category === 'string' && category.trim() ? category.trim() : inferCategoryFromName(productName),
      price: typeof price === 'number' && Number.isFinite(price) && price >= 0 ? price : 0,
      quantity: typeof quantity === 'number' && Number.isFinite(quantity) && quantity >= 1 ? Math.round(quantity) : 1,
      imageUri: typeof thumb === 'string' && thumb.length > 0 ? `data:image/jpeg;base64,${thumb}` : null,
    })
  }
  if (items.length === 0) throw new Error('O QR Code lido não tem produtos válidos.')
  return {
    page: typeof payload.p === 'number' && payload.p >= 1 ? payload.p : 1,
    totalPages: typeof payload.t === 'number' && payload.t >= 1 ? payload.t : 1,
    items,
  }
}

// --- Junção com a lista de destino ---

export function normalizeName(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export interface ExistingLike {
  uuid: string | null
  product_name: string
  brand: string
  unit: string
  price: number
  quantity: number
}

/** Item da lista de destino que corresponde ao recebido (mesmo uuid, ou mesmo nome + unidade e marca compatível). */
export function findMatch<T extends ExistingLike>(existing: T[], incoming: TransferItem): T | null {
  const byUuid = existing.find((e) => e.uuid && e.uuid === incoming.uuid)
  if (byUuid) return byUuid
  const name = normalizeName(incoming.productName)
  const brand = normalizeName(incoming.brand)
  return (
    existing.find((e) => {
      if (normalizeName(e.product_name) !== name) return false
      if ((e.unit || 'un') !== 'un') return false // o QR não leva unidade: assume "un"
      const eb = normalizeName(e.brand || '')
      return !eb || !brand || eb === brand
    }) ?? null
  )
}

export type MergeMode = 'sum' | 'separate'

export interface ImportRow {
  item: TransferItem
  selected: boolean
  mode: MergeMode
}

export function lineTotal(price: number, quantity: number): number {
  return (Number(price) || 0) * (Number(quantity) || 0)
}

/** Totais antes de confirmar. Ao somar, vale o preço que já está na lista (ou o recebido, se o da lista for 0). */
export function computeImportTotals<T extends ExistingLike>(existing: T[], rows: ImportRow[]) {
  const currentTotal = existing.reduce((s, e) => s + lineTotal(e.price, e.quantity), 0)
  let incomingTotal = 0
  let added = 0
  let merged = 0
  let newTotal = currentTotal
  for (const r of rows) {
    if (!r.selected) continue
    incomingTotal += lineTotal(r.item.price, r.item.quantity)
    const match = r.mode === 'sum' ? findMatch(existing, r.item) : null
    if (match) {
      const price = match.price > 0 ? match.price : r.item.price
      newTotal += lineTotal(price, match.quantity + r.item.quantity) - lineTotal(match.price, match.quantity)
      merged += 1
    } else {
      newTotal += lineTotal(r.item.price, r.item.quantity)
      added += 1
    }
  }
  return { currentTotal, incomingTotal, newTotal, added, merged }
}

export interface QrImportItem extends ExistingLike {
  uuid: string | null
  session_id: number
  category: string
  notes: string
  checked: number
  image_uri: string | null
  created_at: string
  updated_at?: string | null
}

/**
 * Aplica a importação na lista (função pura). Itens novos ganham uuid novo; os
 * marcados como "somar" aumentam a quantidade do item que já existe.
 */
export function applyQrImport<T extends QrImportItem>(
  items: T[],
  sessionId: number,
  plan: { rows: ImportRow[] },
  nowIso: string,
  makeUuid: () => string,
): { items: T[]; added: number; merged: number } {
  const out = [...items]
  const fresh: T[] = []
  let added = 0
  let merged = 0
  for (const row of plan.rows) {
    if (!row.selected) continue
    const pool = [...fresh, ...out.filter((i) => i.session_id === sessionId)].map((i) => ({
      ...i,
      unit: i.unit || 'un',
      brand: i.brand || '',
    }))
    const match = row.mode === 'sum' ? findMatch(pool, row.item) : null
    if (match) {
      const bump = (it: T): T => ({
        ...it,
        quantity: (Number(it.quantity) || 0) + row.item.quantity,
        price: Number(it.price) > 0 ? it.price : row.item.price,
        updated_at: nowIso,
      })
      const i = out.findIndex((it) => it.session_id === sessionId && it.uuid === match.uuid)
      if (i >= 0) out[i] = bump(out[i])
      else {
        const j = fresh.findIndex((it) => it.uuid === match.uuid)
        if (j >= 0) fresh[j] = bump(fresh[j])
      }
      merged += 1
    } else {
      fresh.push({
        uuid: makeUuid(),
        updated_at: nowIso,
        session_id: sessionId,
        product_name: row.item.productName,
        brand: row.item.brand,
        category: row.item.category,
        unit: 'un',
        notes: '',
        checked: 0,
        price: row.item.price,
        quantity: row.item.quantity,
        image_uri: row.item.imageUri ?? null,
        created_at: nowIso,
      } as T)
      added += 1
    }
  }
  return { items: [...fresh, ...out], added, merged }
}
