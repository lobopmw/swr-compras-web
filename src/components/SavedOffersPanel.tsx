import { ListPlus, Search, SlidersHorizontal, Trash2, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  formatCurrency,
  inferCategoryFromName,
  PRODUCT_CATEGORIES,
  type BackupOffer,
  type BackupSession,
} from '../types/compras'
import { ProductAvatar } from './ProductAvatar'

type Sort = 'recent' | 'cheap' | 'expensive' | 'name'

const SORTS: { value: Sort; label: string }[] = [
  { value: 'recent', label: 'Mais recentes' },
  { value: 'cheap', label: 'Menor preço' },
  { value: 'expensive', label: 'Maior preço' },
  { value: 'name', label: 'Nome (A-Z)' },
]

const norm = (v: string) =>
  v
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

interface SavedOffersPanelProps {
  offers: BackupOffer[]
  /** Listas ativas: a oferta pode ir para qualquer uma, de qualquer mercado. */
  lists: BackupSession[]
  currentListId: number | null
  onChangeList: (id: number) => void
  onAdd: (offer: BackupOffer) => void
  onDelete: (offer: BackupOffer) => void
  onClearAll: () => Promise<boolean>
}

export function SavedOffersPanel({ offers, lists, currentListId, onChangeList, onAdd, onDelete, onClearAll }: SavedOffersPanelProps) {
  const [query, setQuery] = useState('')
  const [store, setStore] = useState('')
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState<Sort>('recent')

  const stores = useMemo(() => {
    const count = new Map<string, number>()
    for (const o of offers) {
      const s = o.store_name.trim() || 'Sem mercado'
      count.set(s, (count.get(s) ?? 0) + 1)
    }
    return Array.from(count.entries()).sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'))
  }, [offers])

  const categories = useMemo(() => {
    const present = new Set(offers.map((o) => inferCategoryFromName(o.product_name)))
    return PRODUCT_CATEGORIES.filter((c) => present.has(c.name)).map((c) => c.name)
  }, [offers])

  const visible = useMemo(() => {
    const q = norm(query)
    const list = offers.filter((o) => {
      if (store && (o.store_name.trim() || 'Sem mercado') !== store) return false
      if (category && inferCategoryFromName(o.product_name) !== category) return false
      if (q && !norm(`${o.product_name} ${o.brand} ${o.store_name}`).includes(q)) return false
      return true
    })
    const sorted = [...list]
    if (sort === 'cheap') sorted.sort((a, b) => a.price - b.price)
    else if (sort === 'expensive') sorted.sort((a, b) => b.price - a.price)
    else if (sort === 'name') sorted.sort((a, b) => a.product_name.localeCompare(b.product_name, 'pt-BR'))
    else sorted.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
    return sorted
  }, [offers, query, store, category, sort])

  const filtering = Boolean(query || store || category)
  const currentList = lists.find((l) => l.id === currentListId) ?? null
  const field =
    'h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-well dark:text-slate-100 dark:[color-scheme:dark]'

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800/80 dark:bg-card sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Ofertas salvas ({offers.length})</h2>
          {offers.length > 0 && (
            <button
              type="button"
              onClick={async () => {
                if (await onClearAll()) {
                  setQuery('')
                  setStore('')
                  setCategory('')
                }
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-2.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-400"
              title="Remover todas as ofertas salvas"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Limpar tudo
            </button>
          )}
        </div>
        <label className="flex w-full items-center gap-2 sm:w-auto">
          <ListPlus className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-400" />
          <span className="shrink-0 text-xs font-semibold text-slate-600 dark:text-slate-300">Adicionar em</span>
          {lists.length > 0 ? (
            <select
              value={currentListId ?? ''}
              onChange={(e) => onChangeList(Number(e.target.value))}
              className={`${field} min-w-0 flex-1 cursor-pointer font-semibold sm:w-56 sm:flex-none`}
            >
              {lists.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.list_name}
                  {l.store_name ? ` · ${l.store_name}` : ''}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-xs text-slate-500 dark:text-slate-400">uma nova lista (criada ao adicionar)</span>
          )}
        </label>
      </div>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        A oferta pode ir para qualquer lista, mesmo de outro mercado. O mercado da oferta fica anotado no item.
      </p>

      {offers.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <div className="relative col-span-2 sm:min-w-56 sm:flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar produto, marca ou mercado"
              className={`${field} w-full pl-8`}
              aria-label="Buscar nas ofertas"
            />
          </div>
          <select value={store} onChange={(e) => setStore(e.target.value)} className={`${field} cursor-pointer`} aria-label="Mercado">
            <option value="">Mercados</option>
            {stores.map(([name, n]) => (
              <option key={name} value={name}>
                {name} ({n})
              </option>
            ))}
          </select>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={`${field} cursor-pointer`} aria-label="Categoria">
            <option value="">Categorias</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <div className="relative col-span-2 sm:col-span-1">
            <SlidersHorizontal className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className={`${field} w-full cursor-pointer pl-8`} aria-label="Ordenar">
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          {filtering && (
            <button
              type="button"
              onClick={() => {
                setQuery('')
                setStore('')
                setCategory('')
              }}
              className="col-span-2 inline-flex h-9 items-center justify-center gap-1 rounded-xl px-3 text-xs font-semibold text-brand-700 hover:bg-brand-500/10 dark:text-brand-400 sm:col-span-1"
            >
              <X className="h-3.5 w-3.5" />
              Limpar filtros
            </button>
          )}
        </div>
      )}

      {offers.length > 0 && (
        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
          {filtering ? `Mostrando ${visible.length} de ${offers.length} ofertas` : `${offers.length} ofertas`}
        </p>
      )}

      {offers.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-500">Nenhuma oferta salva ainda. Envie um encarte acima ou salve ofertas pelo app.</p>
      ) : visible.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-500">Nenhuma oferta com esses filtros.</p>
      ) : (
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {visible.map((offer, idx) => (
            <div
              key={`${offer.uuid ?? offer.product_name}-${idx}`}
              className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-well"
            >
              <div className="flex items-start gap-3">
                <ProductAvatar
                  productName={offer.product_name}
                  brand={offer.brand}
                  category={inferCategoryFromName(offer.product_name)}
                  imageUri={offer.image_uri}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => setStore(store === offer.store_name ? '' : offer.store_name)}
                    title="Filtrar por este mercado"
                    className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 hover:bg-amber-500/25 dark:text-amber-400"
                  >
                    {offer.store_name}
                  </button>
                  <p className="mt-1.5 line-clamp-2 text-sm font-bold text-slate-900 dark:text-white">{offer.product_name}</p>
                  {offer.brand && <p className="text-xs text-slate-400">{offer.brand}</p>}
                  <p className="mt-1.5 text-lg font-extrabold text-brand-700 dark:text-brand-400">{formatCurrency(offer.price)}</p>
                </div>
              </div>

              <div className="mt-3.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onAdd(offer)}
                  title={currentList ? `Adicionar em ${currentList.list_name}` : 'Adicionar numa nova lista'}
                  className="flex-1 truncate rounded-xl bg-brand-700 px-2 py-2 text-xs font-semibold text-white hover:bg-brand-800"
                >
                  + Adicionar{currentList ? ` em ${currentList.list_name}` : ' à lista'}
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(offer)}
                  aria-label="Remover oferta"
                  className="rounded-xl bg-rose-500/10 p-2 text-rose-500 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
