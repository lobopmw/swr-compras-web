import { BookmarkPlus, CheckSquare, ListPlus, Loader2, Square, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { ProductAvatar } from './ProductAvatar'
import {
  formatCurrency,
  PRODUCT_CATEGORIES,
  type ProductCategory,
} from '../types/compras'

export interface FlyerProductDraft {
  productName: string
  brand: string
  price: number
  condition: string
  category: ProductCategory
  quantity: number
  imageUri: string | null
}

interface FlyerProductsModalProps {
  isOpen: boolean
  storeName: string
  products: FlyerProductDraft[]
  targetListName: string
  onClose: () => void
  onAddToList: (selected: FlyerProductDraft[], storeName: string) => void
  onSaveOffers: (selected: FlyerProductDraft[], storeName: string) => void
}

interface Row extends FlyerProductDraft {
  selected: boolean
  priceText: string
  qtyText: string
}

function toPriceText(n: number): string {
  return n > 0 ? n.toFixed(2).replace('.', ',') : ''
}

function parseNumber(text: string): number {
  const clean = text.trim().replace(/\s/g, '')
  if (!clean) return 0
  // "1.234,56" -> 1234.56 ; "6,90" -> 6.9 ; "6.90" -> 6.9
  const normalized = clean.includes(',') ? clean.replace(/\./g, '').replace(',', '.') : clean
  const n = Number(normalized)
  return Number.isFinite(n) ? n : 0
}

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-[#070c18] dark:text-white'

export function FlyerProductsModal({
  isOpen,
  storeName,
  products,
  targetListName,
  onClose,
  onAddToList,
  onSaveOffers,
}: FlyerProductsModalProps) {
  const [rows, setRows] = useState<Row[]>([])
  const [store, setStore] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    setStore(storeName)
    setRows(
      products.map((p) => ({
        ...p,
        selected: true,
        priceText: toPriceText(p.price),
        qtyText: String(p.quantity || 1),
      })),
    )
    setBusy(false)
  }, [isOpen, products, storeName])

  const selectedRows = useMemo(() => rows.filter((r) => r.selected), [rows])
  const selectedTotal = useMemo(
    () =>
      selectedRows.reduce(
        (sum, r) => sum + parseNumber(r.priceText) * Math.max(parseNumber(r.qtyText), 0),
        0,
      ),
    [selectedRows],
  )
  const allSelected = rows.length > 0 && selectedRows.length === rows.length

  if (!isOpen) return null

  function update(idx: number, patch: Partial<Row>) {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)))
  }

  function toDrafts(list: Row[]): FlyerProductDraft[] {
    return list
      .filter((r) => r.productName.trim())
      .map((r) => ({
        productName: r.productName.trim(),
        brand: r.brand.trim(),
        price: Math.max(Math.round(parseNumber(r.priceText) * 100) / 100, 0),
        condition: r.condition.trim(),
        category: r.category,
        quantity: Math.max(parseNumber(r.qtyText) || 1, 0.01),
        imageUri: r.imageUri,
      }))
  }

  function handleAdd() {
    const drafts = toDrafts(selectedRows)
    if (drafts.length === 0 || busy) return
    setBusy(true)
    onAddToList(drafts, store.trim() || 'Supermercado')
  }

  function handleSaveOffers() {
    const drafts = toDrafts(selectedRows)
    if (drafts.length === 0 || busy) return
    setBusy(true)
    onSaveOffers(drafts, store.trim() || 'Supermercado')
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-3xl flex-col rounded-t-2xl bg-white shadow-2xl dark:border dark:border-slate-800 dark:bg-[#0d1424] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 p-5 dark:border-slate-800">
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Produtos do encarte ({rows.length})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Confira, edite e marque os produtos. {selectedRows.length} selecionado(s) •{' '}
              {formatCurrency(selectedTotal)}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Mercado
              </label>
              <input
                value={store}
                onChange={(e) => setStore(e.target.value)}
                className={`${inputClass} max-w-xs`}
              />
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex items-center justify-between px-5 pt-3">
          <button
            type="button"
            onClick={() => setRows((prev) => prev.map((r) => ({ ...r, selected: !allSelected })))}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-300"
          >
            {allSelected ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}
            {allSelected ? 'Desmarcar todos' : 'Marcar todos'}
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-5 pt-3">
          {rows.map((row, idx) => (
            <div
              key={idx}
              className={`flex gap-3 rounded-xl border p-3 transition ${
                row.selected
                  ? 'border-indigo-500/40 bg-indigo-500/5'
                  : 'border-slate-200 opacity-60 dark:border-slate-800'
              }`}
            >
              <button
                type="button"
                onClick={() => update(idx, { selected: !row.selected })}
                className="self-start pt-1 text-indigo-600 dark:text-indigo-300"
                title={row.selected ? 'Desmarcar' : 'Marcar'}
              >
                {row.selected ? <CheckSquare className="h-5 w-5" /> : <Square className="h-5 w-5" />}
              </button>
              <div className="shrink-0">
                <ProductAvatar
                  productName={row.productName}
                  brand={row.brand}
                  category={row.category}
                  imageUri={row.imageUri}
                  size="lg"
                />
              </div>
              <div className="grid min-w-0 flex-1 grid-cols-2 gap-2 sm:grid-cols-6">
                <input
                  value={row.productName}
                  onChange={(e) => update(idx, { productName: e.target.value })}
                  placeholder="Produto"
                  className={`${inputClass} col-span-2 sm:col-span-3`}
                />
                <input
                  value={row.brand}
                  onChange={(e) => update(idx, { brand: e.target.value })}
                  placeholder="Marca"
                  className={`${inputClass} sm:col-span-2`}
                />
                <select
                  value={row.category}
                  onChange={(e) => update(idx, { category: e.target.value as ProductCategory })}
                  className={inputClass}
                >
                  {PRODUCT_CATEGORIES.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-1">
                  <span className="text-[11px] text-slate-500">R$</span>
                  <input
                    value={row.priceText}
                    onChange={(e) => update(idx, { priceText: e.target.value })}
                    inputMode="decimal"
                    placeholder="0,00"
                    className={inputClass}
                  />
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-[11px] text-slate-500">Qtd</span>
                  <input
                    value={row.qtyText}
                    onChange={(e) => update(idx, { qtyText: e.target.value })}
                    inputMode="decimal"
                    className={inputClass}
                  />
                </div>
                <input
                  value={row.condition}
                  onChange={(e) => update(idx, { condition: e.target.value })}
                  placeholder="Condição (ex: preço no app)"
                  className={`${inputClass} col-span-2 sm:col-span-4`}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-2 border-t border-slate-200 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            disabled={selectedRows.length === 0 || busy}
            onClick={handleSaveOffers}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-indigo-500/40 px-4 py-2 text-sm font-semibold text-indigo-600 hover:bg-indigo-500/10 disabled:opacity-50 dark:text-indigo-300"
          >
            <BookmarkPlus className="h-4 w-4" />
            Salvar em ofertas ({selectedRows.length})
          </button>
          <button
            type="button"
            disabled={selectedRows.length === 0 || busy}
            onClick={handleAdd}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ListPlus className="h-4 w-4" />}
            Adicionar à lista “{targetListName}” ({selectedRows.length})
          </button>
        </div>
      </div>
    </div>
  )
}
