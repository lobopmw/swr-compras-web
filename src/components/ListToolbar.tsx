import {
  CheckSquare,
  ChevronDown,
  Eraser,
  FilterX,
  ListChecks,
  Square,
  Trash2, SlidersHorizontal
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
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
  onClearList: () => void
}

const SORT_OPTIONS: Option[] = [
  { value: 'category', label: 'Categoria' },
  { value: 'name', label: 'Nome (A–Z)' },
  { value: 'priceAsc', label: 'Menor preço' },
  { value: 'priceDesc', label: 'Maior preço' },
  { value: 'totalDesc', label: 'Maior total' },
]

const selectClass =
  'rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#070c18] dark:text-slate-100'

export function ListToolbar(props: ListToolbarProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  // No celular os filtros ficam recolhidos atrás do botão "Filtros".
  const [filtersOpen, setFiltersOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    function onDocClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [menuOpen])

  const statusButtons: { value: ItemStatusFilter; label: string }[] = [
    { value: 'all', label: `Todos (${props.totalCount})` },
    { value: 'pending', label: `Pendentes (${props.pendingCount})` },
    { value: 'checked', label: `No carrinho (${props.checkedCount})` },
  ]

  function act(fn: () => void) {
    setMenuOpen(false)
    fn()
  }

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800/80 dark:bg-[#0d1424] sm:p-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex w-full rounded-xl bg-slate-100 p-1 dark:bg-slate-800/70 sm:inline-flex sm:w-auto">
          {statusButtons.map((b) => (
            <button
              key={b.value}
              type="button"
              onClick={() => props.onStatus(b.value)}
              className={`flex-1 whitespace-nowrap rounded-lg px-1.5 py-2 text-[11px] font-semibold transition min-[400px]:text-xs sm:flex-none sm:px-3 sm:py-1.5 ${
                props.status === b.value
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-emerald-600 dark:text-white'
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
              ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" />
          Filtros{props.hasActiveFilters ? ' •' : ''}
        </button>
        <div className="relative ml-auto" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ListChecks className="h-4 w-4" />
            Ações da lista
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 z-30 mt-1.5 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl dark:border-slate-700 dark:bg-[#0d1424]">
              <MenuItem icon={<CheckSquare className="h-4 w-4" />} onClick={() => act(props.onCheckAll)}>
                Marcar todos
              </MenuItem>
              <MenuItem icon={<Square className="h-4 w-4" />} onClick={() => act(props.onUncheckAll)}>
                Desmarcar todos
              </MenuItem>
              <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
              <MenuItem
                icon={<Eraser className="h-4 w-4" />}
                danger
                disabled={props.checkedCount === 0}
                onClick={() => act(props.onRemoveChecked)}
              >
                Remover itens marcados ({props.checkedCount})
              </MenuItem>
              <MenuItem
                icon={<Trash2 className="h-4 w-4" />}
                danger
                disabled={props.totalCount === 0}
                onClick={() => act(props.onClearList)}
              >
                Limpar lista completa ({props.totalCount})
              </MenuItem>
            </div>
          )}
        </div>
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
            className="h-3.5 w-3.5 accent-emerald-600"
          />
          Só promoção/condição
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-slate-500 dark:text-slate-400">
          Mostrando <strong className="text-slate-800 dark:text-slate-100">{props.shownCount}</strong>{' '}
          de {props.totalCount} itens •{' '}
          <strong className="text-emerald-600 dark:text-emerald-400">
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

function MenuItem({
  icon,
  children,
  onClick,
  danger,
  disabled,
}: {
  icon: React.ReactNode
  children: React.ReactNode
  onClick: () => void
  danger?: boolean
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
        danger
          ? 'text-rose-600 hover:bg-rose-500/10 dark:text-rose-400'
          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
      }`}
    >
      {icon}
      {children}
    </button>
  )
}
