import { ArrowDownRight, ArrowUpRight, BarChart3, PiggyBank, ShoppingBag, Store, Tag, TrendingUp } from 'lucide-react'
import { useMemo, useState } from 'react'
import { formatCurrency, getCategoryColor, type BackupItem, type BackupSession } from '../types/compras'
import { CategoryDonutChart, type DonutCategoryEntry } from './CategoryDonutChart'

type Period = 'month' | '3m' | '6m' | 'all'

const PERIODS: { value: Period; label: string }[] = [
  { value: 'month', label: 'Este mês' },
  { value: '3m', label: '3 meses' },
  { value: '6m', label: '6 meses' },
  { value: 'all', label: 'Tudo' },
]

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

interface ChartsPageProps {
  sessions: BackupSession[]
  items: BackupItem[]
  /** Lista aberta agora (para comparar com a média das compras). */
  currentListName: string | null
  currentListTotal: number
}

const lineTotal = (it: BackupItem) => (Number(it.price) || 0) * (Number(it.quantity) || 1)
const sessionDate = (s: BackupSession) => s.completed_at || s.created_at
const monthKey = (iso: string) => iso.slice(0, 7)
const productKey = (it: BackupItem) =>
  `${it.product_name.trim().toLowerCase()}|${(it.brand || '').trim().toLowerCase()}`

function shiftMonth(key: string, delta: number): string {
  const [y, m] = key.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function monthLabel(key: string, withYear = false): string {
  const [y, m] = key.split('-').map(Number)
  return `${MONTHS[m - 1]}${withYear ? `/${String(y).slice(2)}` : ''}`
}

/** "Preço no app (normal R$ 12,90)" → 12.9 */
export function parseNormalPrice(notes: string): number | null {
  const m = /normal\s*:?\s*R\$\s*([\d.]+,\d{1,2}|\d+(?:[.,]\d{1,2})?)/i.exec(notes || '')
  if (!m) return null
  const raw = m[1].includes(',') ? m[1].replace(/\./g, '').replace(',', '.') : m[1]
  const v = Number(raw)
  return Number.isFinite(v) && v > 0 ? v : null
}

const pct = (v: number) => `${v >= 0 ? '+' : ''}${v.toFixed(0)}%`

export function ChartsPage({ sessions, items, currentListName, currentListTotal }: ChartsPageProps) {
  const [period, setPeriod] = useState<Period>('3m')
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)

  const nowKey = monthKey(new Date().toISOString())

  const data = useMemo(() => {
    const completed = sessions.filter((s) => s.status === 'completed')
    const firstKey =
      period === 'month' ? nowKey : period === '3m' ? shiftMonth(nowKey, -2) : period === '6m' ? shiftMonth(nowKey, -5) : ''
    const inPeriod = completed.filter((s) => !firstKey || monthKey(sessionDate(s)) >= firstKey)
    const ids = new Set(inPeriod.map((s) => s.id))
    const periodItems = items.filter((it) => ids.has(it.session_id))

    // Totais por compra
    const bySession = new Map<number, number>()
    for (const it of periodItems) bySession.set(it.session_id, (bySession.get(it.session_id) ?? 0) + lineTotal(it))
    const total = Array.from(bySession.values()).reduce((a, b) => a + b, 0)
    const purchases = inPeriod.length
    const avgPerPurchase = purchases ? total / purchases : 0

    // Mês atual x anterior (sempre, independente do período)
    const allTotals = new Map<string, number>()
    const allIds = new Map(completed.map((s) => [s.id, monthKey(sessionDate(s))]))
    for (const it of items) {
      const k = allIds.get(it.session_id)
      if (k) allTotals.set(k, (allTotals.get(k) ?? 0) + lineTotal(it))
    }
    const thisMonth = allTotals.get(nowKey) ?? 0
    const lastMonth = allTotals.get(shiftMonth(nowKey, -1)) ?? 0
    const monthDelta = lastMonth > 0 ? ((thisMonth - lastMonth) / lastMonth) * 100 : null

    // Gasto por mês (barras)
    const nMonths = period === 'month' ? 1 : period === '3m' ? 3 : period === '6m' ? 6 : 12
    let startKey = shiftMonth(nowKey, -(nMonths - 1))
    if (period === 'all' && completed.length) {
      const oldest = completed.map((s) => monthKey(sessionDate(s))).sort()[0]
      if (oldest > startKey) startKey = oldest
    }
    const monthBars: { key: string; total: number; count: number }[] = []
    for (let k = startKey; k <= nowKey; k = shiftMonth(k, 1)) {
      monthBars.push({ key: k, total: allTotals.get(k) ?? 0, count: completed.filter((s) => monthKey(sessionDate(s)) === k).length })
    }

    // Categorias
    const cat = new Map<string, { total: number; count: number }>()
    for (const it of periodItems) {
      const c = it.category || 'Outros'
      const prev = cat.get(c) ?? { total: 0, count: 0 }
      prev.total += lineTotal(it)
      prev.count += 1
      cat.set(c, prev)
    }
    const categoryEntries: DonutCategoryEntry[] = Array.from(cat.entries())
      .map(([category, v]) => ({ category, total: v.total, count: v.count }))
      .sort((a, b) => b.total - a.total)

    // Mercados
    const store = new Map<string, { total: number; count: number }>()
    for (const s of inPeriod) {
      const name = (s.store_name || '').trim() || 'Sem mercado'
      const prev = store.get(name) ?? { total: 0, count: 0 }
      prev.total += bySession.get(s.id) ?? 0
      prev.count += 1
      store.set(name, prev)
    }
    const stores = Array.from(store.entries())
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.total - a.total)

    // Produtos mais comprados
    const prod = new Map<string, { name: string; category: string; times: number; qty: number; spent: number }>()
    for (const it of periodItems) {
      const k = productKey(it)
      const prev = prod.get(k) ?? { name: it.product_name, category: it.category || 'Outros', times: 0, qty: 0, spent: 0 }
      prev.times += 1
      prev.qty += Number(it.quantity) || 1
      prev.spent += lineTotal(it)
      prod.set(k, prev)
    }
    const topProducts = Array.from(prod.values()).sort((a, b) => b.times - a.times || b.spent - a.spent)

    // Variação de preço: último preço x anterior do mesmo produto (todas as listas)
    const history = new Map<string, { name: string; prices: { at: string; price: number }[] }>()
    for (const it of items) {
      if (!it.price || it.price <= 0) continue
      const k = productKey(it)
      const entry = history.get(k) ?? { name: it.product_name, prices: [] }
      entry.prices.push({ at: it.created_at, price: Number(it.price) })
      history.set(k, entry)
    }
    const changes: { name: string; last: number; previous: number; delta: number }[] = []
    for (const h of history.values()) {
      if (h.prices.length < 2) continue
      h.prices.sort((a, b) => b.at.localeCompare(a.at))
      const last = h.prices[0].price
      const previous = h.prices.find((p) => Math.abs(p.price - last) > 0.004)?.price
      if (previous === undefined) continue
      changes.push({ name: h.name, last, previous, delta: ((last - previous) / previous) * 100 })
    }
    const risers = changes.filter((c) => c.delta > 0).sort((a, b) => b.delta - a.delta).slice(0, 5)
    const fallers = changes.filter((c) => c.delta < 0).sort((a, b) => a.delta - b.delta).slice(0, 5)

    // Economia com ofertas ("normal R$ X" na condição)
    let savings = 0
    let savingsItems = 0
    for (const it of periodItems) {
      const normal = parseNormalPrice(it.notes)
      if (normal && normal > it.price) {
        savings += (normal - it.price) * (Number(it.quantity) || 1)
        savingsItems += 1
      }
    }

    return {
      total,
      purchases,
      avgPerPurchase,
      thisMonth,
      lastMonth,
      monthDelta,
      monthBars,
      categoryEntries,
      stores,
      topProducts,
      risers,
      fallers,
      savings,
      savingsItems,
    }
  }, [sessions, items, period, nowKey])

  const topCategories = data.categoryEntries.slice(0, 5)
  const products = (selectedCategory ? data.topProducts.filter((p) => p.category === selectedCategory) : data.topProducts).slice(0, 8)
  const maxBar = Math.max(1, ...data.monthBars.map((b) => b.total))
  const maxStore = Math.max(1, ...data.stores.map((s) => s.total))
  const listVsAvg = data.avgPerPurchase > 0 ? ((currentListTotal - data.avgPerPurchase) / data.avgPerPurchase) * 100 : null
  const noHistory = data.purchases === 0

  const card = 'rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800/80 dark:bg-card sm:p-5'
  const h2 = 'flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white'
  const muted = 'text-xs text-slate-500 dark:text-slate-400'

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Período */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex w-full rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800/70 sm:w-auto">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              type="button"
              onClick={() => setPeriod(p.value)}
              className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition sm:flex-none sm:py-1.5 ${
                period === p.value
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-brand-700 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400">Calculado com as compras finalizadas do Histórico.</p>
      </div>

      {/* Números principais */}
      <section className="kpi-strip grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Gasto no período" value={formatCurrency(data.total)} hint={`${data.purchases} compra(s)`} />
        <Kpi label="Média por compra" value={formatCurrency(data.avgPerPurchase)} hint="Total ÷ nº de compras" />
        <Kpi
          label="Este mês x anterior"
          value={formatCurrency(data.thisMonth)}
          hint={
            data.monthDelta === null
              ? `Mês passado: ${formatCurrency(data.lastMonth)}`
              : `${pct(data.monthDelta)} vs ${formatCurrency(data.lastMonth)}`
          }
          tone={data.monthDelta === null ? undefined : data.monthDelta > 0 ? 'up' : 'down'}
        />
        <Kpi
          label="Economia com ofertas"
          value={formatCurrency(data.savings)}
          hint={data.savingsItems ? `${data.savingsItems} item(ns) com preço normal informado` : 'Itens de encarte com "normal R$"'}
          tone={data.savings > 0 ? 'down' : undefined}
        />
      </section>

      {noHistory ? (
        <div className={`${card} py-12 text-center`}>
          <BarChart3 className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
          <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">Ainda não há compras finalizadas neste período</p>
          <p className={`${muted} mx-auto mt-1 max-w-sm`}>
            Os gráficos aparecem quando você finaliza uma compra no app (ela vai para o Histórico). Tente o período "Tudo".
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:gap-5 xl:grid-cols-2">
            {/* Gasto por mês */}
            <section className={card}>
              <h2 className={h2}>
                <TrendingUp className="h-4 w-4 text-brand-600" />
                Gasto por mês
              </h2>
              <p className={muted}>Média por compra no período: {formatCurrency(data.avgPerPurchase)}</p>
              <div className="mt-4 flex h-44 items-end gap-1.5 sm:gap-2" role="img" aria-label="Gasto por mês">
                {data.monthBars.map((b) => (
                  <div key={b.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                    <span className="truncate text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                      {b.total > 0 ? formatCurrency(b.total).replace(/,\d{2}$/, '') : ''}
                    </span>
                    <div
                      className={`w-full max-w-12 rounded-t-lg ${b.key === nowKey ? 'bg-brand-600' : 'bg-brand-600/45 dark:bg-brand-500/40'}`}
                      style={{ height: `${Math.max(b.total > 0 ? 4 : 1, (b.total / maxBar) * 100)}%` }}
                      title={`${monthLabel(b.key, true)}: ${formatCurrency(b.total)} em ${b.count} compra(s)`}
                    />
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">{monthLabel(b.key, data.monthBars.length > 6)}</span>
                  </div>
                ))}
              </div>
            </section>

            {/* Categorias (rosca clicável) */}
            <div>
              <CategoryDonutChart
                title="Gasto por categoria"
                entries={data.categoryEntries}
                selectedCategory={selectedCategory}
                onSelectCategory={setSelectedCategory}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:gap-5 xl:grid-cols-3">
            {/* Top 5 categorias */}
            <section className={card}>
              <h2 className={h2}>
                <Tag className="h-4 w-4 text-brand-600" />
                Categorias que mais pesam
              </h2>
              <ul className="mt-3 space-y-2.5">
                {topCategories.map((c) => {
                  const share = data.total ? (c.total / data.total) * 100 : 0
                  return (
                    <li key={c.category}>
                      <button
                        type="button"
                        onClick={() => setSelectedCategory(selectedCategory === c.category ? null : c.category)}
                        className="w-full text-left"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className={`font-semibold ${selectedCategory === c.category ? 'text-brand-700 dark:text-brand-400' : 'text-slate-700 dark:text-slate-200'}`}>
                            {c.category}
                          </span>
                          <span className="text-slate-600 dark:text-slate-300">
                            {formatCurrency(c.total)} · {share.toFixed(0)}%
                          </span>
                        </div>
                        <div className="mt-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800">
                          <div className="h-2 rounded-full" style={{ width: `${share}%`, background: getCategoryColor(c.category) }} />
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>

            {/* Mercados */}
            <section className={card}>
              <h2 className={h2}>
                <Store className="h-4 w-4 text-brand-600" />
                Gasto por mercado
              </h2>
              <ul className="mt-3 space-y-2.5">
                {data.stores.slice(0, 6).map((s) => (
                  <li key={s.name}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate font-semibold text-slate-700 dark:text-slate-200">{s.name}</span>
                      <span className="shrink-0 text-slate-600 dark:text-slate-300">
                        {formatCurrency(s.total)} · {s.count}x
                      </span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800">
                      <div className="h-2 rounded-full bg-sky-600 dark:bg-sky-500" style={{ width: `${(s.total / maxStore) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            {/* Produtos mais comprados */}
            <section className={card}>
              <h2 className={h2}>
                <ShoppingBag className="h-4 w-4 text-brand-600" />
                Mais comprados{selectedCategory ? ` · ${selectedCategory}` : ''}
              </h2>
              {selectedCategory && (
                <button type="button" onClick={() => setSelectedCategory(null)} className="mt-0.5 text-xs font-semibold text-brand-700 dark:text-brand-400">
                  Ver todas as categorias
                </button>
              )}
              <ol className="mt-3 space-y-2">
                {products.map((p, i) => (
                  <li key={p.name + i} className="flex items-center gap-2.5 text-xs">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-medium text-slate-800 dark:text-slate-100">{p.name}</span>
                    <span className="shrink-0 text-slate-500 dark:text-slate-400">
                      {p.times}x · {formatCurrency(p.spent)}
                    </span>
                  </li>
                ))}
                {products.length === 0 && <li className={muted}>Nenhum produto nesta categoria.</li>}
              </ol>
            </section>
          </div>
        </>
      )}

      <div className="grid grid-cols-1 gap-4 sm:gap-5 xl:grid-cols-3">
        {/* Preços que mudaram */}
        <section className={`${card} xl:col-span-2`}>
          <h2 className={h2}>
            <TrendingUp className="h-4 w-4 text-brand-600" />
            Preços que mudaram
          </h2>
          <p className={muted}>Último preço de cada produto comparado com o preço anterior dele.</p>
          {data.risers.length === 0 && data.fallers.length === 0 ? (
            <p className={`${muted} mt-4`}>Ainda não há produto com dois preços diferentes registrados.</p>
          ) : (
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <PriceList title="Mais subiram" rows={data.risers} up />
              <PriceList title="Mais caíram" rows={data.fallers} />
            </div>
          )}
        </section>

        {/* Lista atual x média */}
        <section className={card}>
          <h2 className={h2}>
            <PiggyBank className="h-4 w-4 text-brand-600" />
            Lista atual x média
          </h2>
          {currentListName ? (
            <>
              <p className={muted}>{currentListName}</p>
              <p className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">{formatCurrency(currentListTotal)}</p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                Média das compras no período: <b>{formatCurrency(data.avgPerPurchase)}</b>
              </p>
              {listVsAvg !== null && (
                <p
                  className={`mt-2 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                    listVsAvg > 0
                      ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300'
                      : 'bg-brand-500/10 text-brand-700 dark:text-brand-300'
                  }`}
                >
                  {listVsAvg > 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                  {Math.abs(listVsAvg).toFixed(0)}% {listVsAvg > 0 ? 'acima' : 'abaixo'} da média
                </p>
              )}
            </>
          ) : (
            <p className={`${muted} mt-3`}>Abra ou crie uma lista em Minhas Listas para comparar com a média.</p>
          )}
        </section>
      </div>
    </div>
  )
}

function Kpi({ label, value, hint, tone }: { label: string; value: string; hint: string; tone?: 'up' | 'down' }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800/80 dark:bg-card">
      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
      <p className="text-2xl mt-2 font-bold tracking-tight text-slate-900 dark:text-white">{value}</p>
      <p
        className={`mt-1 text-xs font-medium ${
          tone === 'up' ? 'text-rose-700 dark:text-rose-300' : tone === 'down' ? 'text-brand-700 dark:text-brand-400' : 'text-slate-500 dark:text-slate-400'
        }`}
      >
        {hint}
      </p>
    </div>
  )
}

function PriceList({ title, rows, up }: { title: string; rows: { name: string; last: number; previous: number; delta: number }[]; up?: boolean }) {
  return (
    <div>
      <p className={`mb-2 text-xs font-bold ${up ? 'text-rose-700 dark:text-rose-300' : 'text-brand-700 dark:text-brand-400'}`}>{title}</p>
      {rows.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">Nenhum.</p>
      ) : (
        <ul className="space-y-1.5">
          {rows.map((r) => (
            <li key={r.name} className="flex items-center gap-2 text-xs">
              <span className="min-w-0 flex-1 truncate font-medium text-slate-800 dark:text-slate-100">{r.name}</span>
              <span className="shrink-0 text-slate-500 dark:text-slate-400">
                {formatCurrency(r.previous)} → {formatCurrency(r.last)}
              </span>
              <span className={`w-12 shrink-0 text-right font-bold ${up ? 'text-rose-700 dark:text-rose-300' : 'text-brand-700 dark:text-brand-400'}`}>
                {pct(r.delta)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
