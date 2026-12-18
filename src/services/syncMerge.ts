// Mesclagem do backup do SWR Compras entre aparelhos (web e APK).
// ARQUIVO IDÊNTICO nos dois projetos: swr-compras-web/src/services/syncMerge.ts
// e mercado-scanner/src/services/syncMerge.ts. Sem imports, para rodar em
// qualquer lugar (inclusive nos testes com `node`).
//
// Ideia: mesclagem em 3 vias. "base" é o último estado que este aparelho
// sabe que estava na nuvem; "local" é o estado atual do aparelho; "remote" é
// o que está na nuvem agora. Para cada lista/item/oferta:
//   - mudou só de um lado  -> fica a mudança;
//   - foi apagado de um lado e o outro não mexeu -> apaga;
//   - foi apagado de um lado e editado no outro -> mantém a edição;
//   - editado nos dois lados de forma diferente -> vence o mais novo
//     (updated_at) e, sem essa informação, vence o deste aparelho.
// Sem base (primeira sincronização): une os dois lados, nada é apagado.

export interface SyncSession {
  id: number
  uuid?: string | null
  updated_at?: string | null
  list_name: string
  store_name: string
  environment?: string | null
  status: string
  is_active: number
  created_at: string
  completed_at: string | null
  payments_json: string
  receipt_image_uri?: string | null
}

export interface SyncItem {
  uuid: string | null
  updated_at?: string | null
  session_id: number
  product_name: string
  brand: string
  category: string
  unit: string
  notes: string
  checked: number
  price: number
  quantity: number
  image_uri: string | null
  created_at: string
}

export interface SyncOffer {
  uuid?: string | null
  store_name: string
  product_name: string
  brand: string
  price: number
  image_uri: string | null
  created_at: string
}

export interface SyncSnapshot {
  version: number
  exportedAt: string
  sessions: SyncSession[]
  items: SyncItem[]
  savedOffers: SyncOffer[]
}

export function sessionKey(s: SyncSession): string {
  return s.uuid && s.uuid.trim() ? s.uuid.trim() : `s-${s.created_at}`
}

function itemKey(it: SyncItem): string {
  return it.uuid && it.uuid.trim() ? it.uuid.trim() : `i-${it.created_at}-${it.product_name}`
}

function offerKey(o: SyncOffer): string {
  return o.uuid && o.uuid.trim()
    ? o.uuid.trim()
    : `o-${o.created_at}-${o.store_name}-${o.product_name}-${o.price}`
}

interface NormSession {
  key: string
  data: Omit<SyncSession, 'id' | 'uuid'>
  id: number
}
interface NormItem {
  key: string
  sessionKey: string
  data: Omit<SyncItem, 'uuid' | 'session_id'>
}
interface NormOffer {
  key: string
  data: Omit<SyncOffer, 'uuid'>
}

interface Norm {
  sessions: Map<string, NormSession>
  items: Map<string, NormItem>
  offers: Map<string, NormOffer>
}

function normalize(snap: SyncSnapshot | null | undefined): Norm | null {
  if (!snap) return null
  const sessions = new Map<string, NormSession>()
  const idToKey = new Map<number, string>()
  for (const s of snap.sessions ?? []) {
    const key = sessionKey(s)
    const { id, uuid: _u, ...data } = s
    void _u
    sessions.set(key, { key, data, id })
    idToKey.set(id, key)
  }
  const items = new Map<string, NormItem>()
  for (const it of snap.items ?? []) {
    const sKey = idToKey.get(it.session_id)
    if (!sKey) continue // item órfão: ignora
    const key = itemKey(it)
    const { uuid: _u, session_id: _s, ...data } = it
    void _u
    void _s
    items.set(key, { key, sessionKey: sKey, data })
  }
  const offers = new Map<string, NormOffer>()
  for (const o of snap.savedOffers ?? []) {
    const key = offerKey(o)
    const { uuid: _u, ...data } = o
    void _u
    offers.set(key, { key, data })
  }
  return { sessions, items, offers }
}

// Compara o conteúdo ignorando updated_at (que muda sem mudar o conteúdo).
function stable(value: unknown): string {
  return JSON.stringify(value, (k, v) => {
    if (k === 'updated_at') return undefined
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      return Object.keys(v)
        .sort()
        .reduce<Record<string, unknown>>((acc, key) => {
          acc[key] = (v as Record<string, unknown>)[key]
          return acc
        }, {})
    }
    return v
  })
}

function contentOf(v: NormSession | NormItem | NormOffer): string {
  if ('sessionKey' in v) return stable({ s: v.sessionKey, d: v.data })
  return stable(v.data)
}

function updatedAtOf(v: NormSession | NormItem | NormOffer): string {
  const d = v.data as { updated_at?: string | null }
  return typeof d.updated_at === 'string' ? d.updated_at : ''
}

function merge3<T extends NormSession | NormItem | NormOffer>(
  base: Map<string, T> | null,
  local: Map<string, T>,
  remote: Map<string, T>,
): Map<string, T> {
  const out = new Map<string, T>()
  const keys = new Set<string>([...local.keys(), ...remote.keys(), ...(base ? base.keys() : [])])
  for (const k of keys) {
    const l = local.get(k)
    const r = remote.get(k)
    const b = base ? base.get(k) : undefined

    if (!base) {
      // Primeira sincronização: união. Se existir dos dois lados, o mais novo
      // (updated_at) vence; empate -> nuvem.
      if (l && r) {
        out.set(k, updatedAtOf(l) > updatedAtOf(r) ? l : r)
      } else if (l || r) {
        out.set(k, (l ?? r) as T)
      }
      continue
    }

    if (l && r) {
      const lc = contentOf(l)
      const rc = contentOf(r)
      if (lc === rc) {
        out.set(k, l)
      } else if (b && lc === contentOf(b)) {
        out.set(k, r) // só a nuvem mudou
      } else if (b && rc === contentOf(b)) {
        out.set(k, l) // só este aparelho mudou
      } else {
        // Mudou dos dois lados: vence o mais novo; sem data, vence este aparelho.
        out.set(k, updatedAtOf(r) > updatedAtOf(l) ? r : l)
      }
    } else if (l && !r) {
      // Não está na nuvem: ou é novo aqui, ou foi apagado lá.
      if (!b) out.set(k, l)
      else if (contentOf(l) !== contentOf(b)) out.set(k, l) // editado aqui: mantém
      // senão: apagado na nuvem e intacto aqui -> apaga
    } else if (!l && r) {
      if (!b) out.set(k, r)
      else if (contentOf(r) !== contentOf(b)) out.set(k, r) // editado lá: mantém
      // senão: apagado aqui e intacto na nuvem -> apaga
    }
  }
  return out
}

export interface MergeResult {
  snapshot: SyncSnapshot
  /** true se o resultado é diferente do estado local (precisa aplicar aqui). */
  changedLocal: boolean
  /** true se o resultado é diferente da nuvem (precisa enviar). */
  changedRemote: boolean
}

/** Conteúdo canônico (sem ids numéricos), para comparar snapshots. */
export function snapshotFingerprint(snap: SyncSnapshot | null | undefined): string {
  const n = normalize(snap)
  if (!n) return ''
  const pick = <T,>(m: Map<string, T>) =>
    [...m.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, v]) => [k, contentOf(v as never)])
  return stable({ s: pick(n.sessions), i: pick(n.items), o: pick(n.offers) })
}

export function mergeSnapshots(
  base: SyncSnapshot | null,
  local: SyncSnapshot,
  remote: SyncSnapshot,
): MergeResult {
  const nb = normalize(base)
  const nl = normalize(local) as Norm
  const nr = normalize(remote) as Norm

  const sessions = merge3(nb?.sessions ?? null, nl.sessions, nr.sessions)
  const items = merge3(nb?.items ?? null, nl.items, nr.items)
  const offers = merge3(nb?.offers ?? null, nl.offers, nr.offers)

  // Item cuja lista sumiu: traz a lista de volta (de onde existir) para não
  // perder o item; se não existir em lugar nenhum, o item sai.
  for (const [k, it] of items) {
    if (sessions.has(it.sessionKey)) continue
    const back =
      nl.sessions.get(it.sessionKey) ?? nr.sessions.get(it.sessionKey) ?? nb?.sessions.get(it.sessionKey)
    if (back) sessions.set(it.sessionKey, back)
    else items.delete(k)
  }

  // Ids numéricos: mantém os deste aparelho; os novos ganham ids livres.
  const usedIds = new Set<number>()
  const idFor = new Map<string, number>()
  for (const [k] of sessions) {
    const localId = nl.sessions.get(k)?.id
    if (localId !== undefined && !usedIds.has(localId)) {
      idFor.set(k, localId)
      usedIds.add(localId)
    }
  }
  let nextId = Math.max(0, ...usedIds, ...[...nr.sessions.values()].map((s) => s.id)) + 1
  for (const [k, s] of sessions) {
    if (idFor.has(k)) continue
    let id = s.id
    if (usedIds.has(id)) id = nextId++
    idFor.set(k, id)
    usedIds.add(id)
  }

  const outSessions: SyncSession[] = [...sessions.values()]
    .map((s) => ({ ...(s.data as SyncSession), id: idFor.get(s.key) as number, uuid: s.key }))
    .sort((a, b) => a.id - b.id)
  const outItems: SyncItem[] = [...items.values()].map((it) => ({
    ...(it.data as SyncItem),
    uuid: it.key,
    session_id: idFor.get(it.sessionKey) as number,
  }))
  const outOffers: SyncOffer[] = [...offers.values()].map((o) => ({
    ...(o.data as SyncOffer),
    uuid: o.key,
  }))

  const snapshot: SyncSnapshot = {
    version: Math.max(local.version || 1, remote.version || 1),
    exportedAt: new Date().toISOString(),
    sessions: outSessions,
    items: outItems,
    savedOffers: outOffers,
  }
  const fp = snapshotFingerprint(snapshot)
  return {
    snapshot,
    changedLocal: fp !== snapshotFingerprint(local),
    changedRemote: fp !== snapshotFingerprint(remote),
  }
}

// ---------------------------------------------------------------------------
// Motor de sincronização (igual no web e no APK; o acesso à rede/armazenamento
// vem de fora, por SyncIO).

export interface RemoteBackup {
  exists: boolean
  updatedAt: string | null
  snapshot: SyncSnapshot | null
}

export interface SyncIO {
  /** Só a data da nuvem (barato). undefined = não existe backup na nuvem. */
  getRemoteUpdatedAt(): Promise<string | null | undefined>
  getRemote(): Promise<RemoteBackup>
  /**
   * Grava na nuvem SÓ se ela ainda estiver em expectedUpdatedAt (null = criar).
   * ok=false quando outro aparelho gravou antes (conflito).
   */
  putRemote(
    snapshot: SyncSnapshot,
    expectedUpdatedAt: string | null,
  ): Promise<{ ok: boolean; updatedAt: string | null }>
  getLocal(): Promise<SyncSnapshot>
  /** Aplica no aparelho SÓ se o estado local ainda for o mesmo (impressão digital). */
  applyLocal(snapshot: SyncSnapshot, expectedLocalFingerprint: string): Promise<boolean>
  getBase(): Promise<{ snapshot: SyncSnapshot | null; remoteUpdatedAt: string | null }>
  setBase(snapshot: SyncSnapshot, remoteUpdatedAt: string | null): Promise<void>
}

export interface SyncOutcome {
  pulled: boolean
  pushed: boolean
  remoteUpdatedAt: string | null
}

export async function runSync(io: SyncIO, maxAttempts = 3): Promise<SyncOutcome> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const base = await io.getBase()
    const local = await io.getLocal()
    const localFp = snapshotFingerprint(local)

    // Caminho rápido: nuvem igual à última vista e nada mudou aqui.
    const meta = await io.getRemoteUpdatedAt()
    if (
      base.snapshot &&
      meta &&
      meta === base.remoteUpdatedAt &&
      localFp === snapshotFingerprint(base.snapshot)
    ) {
      return { pulled: false, pushed: false, remoteUpdatedAt: meta }
    }

    const remote = await io.getRemote()
    if (!remote.exists || !remote.snapshot) {
      const res = await io.putRemote(local, null)
      if (!res.ok) continue
      await io.setBase(local, res.updatedAt)
      return { pulled: false, pushed: true, remoteUpdatedAt: res.updatedAt }
    }

    const merged = mergeSnapshots(base.snapshot, local, remote.snapshot)
    let remoteUpdatedAt = remote.updatedAt
    if (merged.changedRemote) {
      const res = await io.putRemote(merged.snapshot, remote.updatedAt)
      if (!res.ok) continue // outro aparelho gravou antes: baixa de novo e mescla
      remoteUpdatedAt = res.updatedAt
    }
    if (merged.changedLocal) {
      const applied = await io.applyLocal(merged.snapshot, localFp)
      if (!applied) continue // mudou algo aqui durante a sincronização: refaz
    }
    await io.setBase(merged.snapshot, remoteUpdatedAt)
    return { pulled: merged.changedLocal, pushed: merged.changedRemote, remoteUpdatedAt }
  }
  throw new Error('Não foi possível sincronizar agora (conflitos seguidos). Tente de novo.')
}
