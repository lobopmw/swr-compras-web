import { CheckSquare, FilterX, SlidersHorizontal, Square, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { formatCurrency } from '../types/compras'

export type ItemStatusFilter = 'all' | 'pending' | 'checked'
export type ItemSort = 'category' | 'name' | 'priceAsc' | 'priceDesc' | 'totalDesc'

interface Option {
  value: string
  label: string
}

interface ListToolbarProps {
  status: ItemStatusFilter
  onStatus: (v: ItemStatusFilter) => void
  category: string | null
  onCategory: (v: string | null) => void
  categoryOptions: { category: string; count: number }[]
  brand: string | null
  onBrand: (v: string | null) => void
  brandOptions: string[]
  onlyDeals: boolean
  onOnlyDeals: (v: boolean) => void
  sort: ItemSort
  onSort: (v: ItemSort) => void
  shownCount: number
  totalCount: number
  shownTotal: number
  pendingCount: number
  checkedCount: number
  hasActiveFilters: boolean
  onClearFilters: () => void
  onCheckAll: () => void
  onUncheckAll: () => void
  onRemoveChecked: () => void
}

const SORT_OPTIONS: Option[] = [
  { value: 'category', label: 'Categoria' },
  { value: 'name', label: 'Nome (A–Z)' },
  { value: 'priceAsc', label: 'Menor preço' },
  { value: 'priceDesc', label: 'Maior preço' },
  { value: 'totalDesc', label: 'Maior total' },
]

const actionClass =
  'inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'

const selectClass =
  'rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-night dark:text-slate-100'

export function ListToolbar(props: ListToolbarProps) {
  // No celular os filtros ficam recolhidos atrás do botão "Filtros".
  const [filtersOpen, setFiltersOpen] = useState(false)
  const allChecked = props.totalCount > 0 && props.checkedCount === props.totalCount

  const statusButtons: { value: ItemStatusFilter; label: string }[] = [
    { value: 'all', label: `Todos (${props.totalCount})` },
    { value: 'pending', label: `Pendentes (${props.pendingCount})` },
    { value: 'checked', label: `No carrinho (${props.checkedCount})` },
  ]

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800/80 dark:bg-card sm:p-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex w-full rounded-xl bg-slate-100 p-1 dark:bg-slate-800/70 sm:inline-flex sm:w-auto">
          {statusButtons.map((b) => (
            <button
              key={b.value}
              type="button"
              onClick={() => props.onStatus(b.value)}
              className={`flex-1 whitespace-nowrap rounded-lg px-1.5 py-2 text-[11px] font-semibold transition min-[400px]:text-xs sm:flex-none sm:px-3 sm:py-1.5 ${
                props.status === b.value
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-brand-700 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setFiltersOpen((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold sm:hidden ${
            filtersOpen || props.hasActiveFilters
              ? 'border-brand-500/50 bg-brand-500/10 text-brand-700 dark:text-brand-300'
              : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" />
          Filtros{props.hasActiveFilters ? ' •' : ''}
        </button>
      </div>

      {/* Ações da lista, sempre à vista */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={props.onCheckAll}
          disabled={allChecked}
          className={actionClass}
        >
          <CheckSquare className="h-4 w-4" />
          Marcar todos
        </button>
        <button
          type="button"
          onClick={props.onUncheckAll}
          disabled={props.checkedCount === 0}
          className={actionClass}
        >
          <Square className="h-4 w-4" />
          Desmarcar todos
        </button>
        {props.checkedCount > 0 && (
          <button
            type="button"
            onClick={props.onRemoveChecked}
            className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition sm:ml-auto sm:w-auto ${
              allChecked
                ? 'bg-rose-600 text-white shadow-md shadow-rose-600/25 hover:bg-rose-700'
                : 'border border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20'
            }`}
          >
            <Trash2 className="h-4 w-4" />
            {allChecked ? `Apagar todos os ${props.checkedCount} itens` : `Apagar itens marcados (${props.checkedCount})`}
          </button>
        )}
      </div>

      <div className={`${filtersOpen ? 'grid' : 'hidden'} grid-cols-2 gap-2 sm:grid sm:grid-cols-4`}>
        <select
          value={props.category ?? ''}
          onChange={(e) => props.onCategory(e.target.value || null)}
          className={selectClass}
          aria-label="Categoria"
        >
          <option value="">Todas as categorias</option>
          {props.categoryOptions.map((c) => (
            <option key={c.category} value={c.category}>
              {c.category} ({c.count})
            </option>
          ))}
        </select>
        <select
          value={props.brand ?? ''}
          onChange={(e) => props.onBrand(e.target.value || null)}
          className={selectClass}
          aria-label="Marca"
        >
          <option value="">Todas as marcas</option>
          {props.brandOptions.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
        <select
          value={props.sort}
          onChange={(e) => props.onSort(e.target.value as ItemSort)}
          className={selectClass}
          aria-label="Ordenar por"
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              Ordenar: {o.label}
            </option>
          ))}
        </select>
        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200">
          <input
            type="checkbox"
            checked={props.onlyDeals}
            onChange={(e) => props.onOnlyDeals(e.target.checked)}
            className="h-3.5 w-3.5 accent-brand-600"
          />
          Só promoção/condição
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-slate-500 dark:text-slate-400">
          Mostrando <strong className="text-slate-800 dark:text-slate-100">{props.shownCount}</strong>{' '}
          de {props.totalCount} itens •{' '}
          <strong className="text-brand-700 dark:text-brand-400">
            {formatCurrency(props.shownTotal)}
          </strong>
        </span>
        {props.hasActiveFilters && (
          <button
            type="button"
            onClick={props.onClearFilters}
            className="inline-flex items-center gap-1 font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          >
            <FilterX className="h-3.5 w-3.5" />
            Limpar filtros
          </button>
        )}
      </div>
    </div>
  )
}
