import { ArrowDownRight, ArrowUpRight, BarChart3, CalendarDays, ChevronDown, Minus, PiggyBank, ShoppingBag, Store, Tag, TrendingUp } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import {
  formatCurrency,
  getCategoryColor,
  normalizeEnvironment,
  SHOPPING_ENVIRONMENTS,
  type BackupItem,
  type BackupSession,
  type ShoppingEnvironment,
} from '../types/compras'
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

type StoreTrend = 'up' | 'down' | 'flat' | 'new'

const pct = (v: number) => `${v >= 0 ? '+' : ''}${v.toFixed(0)}%`

export function ChartsPage({ sessions, items, currentListName, currentListTotal }: ChartsPageProps) {
  const [period, setPeriod] = useState<Period>('3m')
  const [selectedEnv, setSelectedEnv] = useState<ShoppingEnvironment | 'ALL'>('ALL')
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)
  /** Mês tocado/clicado no gráfico de barras (mostra o balão). */
  const [activeMonth, setActiveMonth] = useState<string | null>(null)
  const [hoverMonth, setHoverMonth] = useState<string | null>(null)

  const nowKey = monthKey(new Date().toISOString())

  const availableEnvs = useMemo(() => {
    const counts = new Map<ShoppingEnvironment, number>()
    for (const s of sessions) {
      if (s.status !== 'completed') continue
      const env = normalizeEnvironment(s.environment)
      counts.set(env, (counts.get(env) ?? 0) + 1)
    }
    return SHOPPING_ENVIRONMENTS.filter((e) => (counts.get(e.id) ?? 0) > 0).map((e) => ({
      ...e,
      count: counts.get(e.id) ?? 0,
    }))
  }, [sessions])

  const data = useMemo(() => {
    const completed = sessions.filter(
      (s) =>
        s.status === 'completed' &&
        (selectedEnv === 'ALL' || normalizeEnvironment(s.environment) === selectedEnv),
    )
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
    // "Este mês" mostra também o anterior, para dar a comparação
    const nMonths = period === 'month' ? 2 : period === '3m' ? 3 : period === '6m' ? 6 : 12
    let startKey = shiftMonth(nowKey, -(nMonths - 1))
    if (period === 'all' && completed.length) {
      const oldest = completed.map((s) => monthKey(sessionDate(s))).sort()[0]
      if (oldest > startKey) startKey = oldest
    }
    const monthBars: { key: string; total: number; count: number; delta: number | null }[] = []
    for (let k = startKey; k <= nowKey; k = shiftMonth(k, 1)) {
      const total = allTotals.get(k) ?? 0
      const prevTotal = allTotals.get(shiftMonth(k, -1)) ?? 0
      monthBars.push({
        key: k,
        total,
        count: completed.filter((s) => monthKey(sessionDate(s)) === k).length,
        delta: prevTotal > 0 ? ((total - prevTotal) / prevTotal) * 100 : null,
      })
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
    // Tendência por mercado: última compra nele x média das anteriores (todo o histórico)
    const sessionTotals = new Map<number, number>()
    for (const it of items) sessionTotals.set(it.session_id, (sessionTotals.get(it.session_id) ?? 0) + lineTotal(it))
    const trendOf = (name: string): StoreTrend => {
      const visits = completed
        .filter((s) => ((s.store_name || '').trim() || 'Sem mercado') === name)
        .sort((a, b) => sessionDate(b).localeCompare(sessionDate(a)))
        .map((s) => sessionTotals.get(s.id) ?? 0)
      if (visits.length < 2) return 'new'
      const earlier = visits.slice(1, 6)
      const avg = earlier.reduce((a, b) => a + b, 0) / earlier.length
      if (avg <= 0) return 'flat'
      const d = ((visits[0] - avg) / avg) * 100
      return d > 10 ? 'up' : d < -10 ? 'down' : 'flat'
    }
    const stores = Array.from(store.entries())
      .map(([name, v]) => ({ name, ...v, trend: trendOf(name) }))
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
  }, [sessions, items, period, nowKey, selectedEnv])

  const topCategories = data.categoryEntries.slice(0, 5)
  const products = (selectedCategory ? data.topProducts.filter((p) => p.category === selectedCategory) : data.topProducts).slice(0, 8)
  const maxBar = Math.max(1, ...data.monthBars.map((b) => b.total))
  const listVsAvg = data.avgPerPurchase > 0 ? ((currentListTotal - data.avgPerPurchase) / data.avgPerPurchase) * 100 : null
  const noHistory = data.purchases === 0
  const lastKey = shiftMonth(nowKey, -1)
  const monthProgress = data.lastMonth > 0 ? (data.thisMonth / data.lastMonth) * 100 : null
  const selectedKey = activeMonth && data.monthBars.some((b) => b.key === activeMonth) ? activeMonth : nowKey
  const shownKey = hoverMonth ?? selectedKey

  const card = 'rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800/80 dark:bg-card sm:p-5'
  const h2 = 'flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white'
  const muted = 'text-xs text-slate-500 dark:text-slate-400'

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Filtro rápido por ambiente quando há compras em mais de um ramo */}
      {availableEnvs.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSelectedEnv('ALL')
              setSelectedCategory(null)
            }}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              selectedEnv === 'ALL'
                ? 'border-slate-900 bg-slate-900 text-white dark:border-brand-600 dark:bg-brand-600'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-card dark:text-slate-300'
            }`}
          >
            Todos
          </button>
          {availableEnvs.map((env) => {
            const active = selectedEnv === env.id
            return (
              <button
                key={env.id}
                type="button"
                onClick={() => {
                  setSelectedEnv((prev) => (prev === env.id ? 'ALL' : env.id))
                  setSelectedCategory(null)
                }}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'border-brand-700 bg-brand-700 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-card dark:text-slate-300'
                }`}
              >
                {env.shortLabel} ({env.count})
              </button>
            )
          })}
        </div>
      )}

      {/* Título com a variação do mês e o período num único menu */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white sm:text-lg">Resumo de gastos</h2>
            <DeltaChip delta={data.monthDelta} suffix="vs mês anterior" />
          </div>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">Calculado com as compras finalizadas do Histórico.</p>
        </div>
        <label className="relative w-full sm:w-auto">
          <span className="sr-only">Período</span>
          <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-600 dark:text-brand-400" />
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as Period)}
            className="w-full cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-9 text-sm font-semibold text-slate-800 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-card dark:text-slate-100 sm:w-44"
          >
            {PERIODS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
        </label>
      </div>

      {/* Cartões de resumo */}
      <section className="kpi-strip grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          label={`Gasto em ${monthLabel(nowKey)}`}
          value={formatCurrency(data.thisMonth)}
          hint={monthProgress === null ? `Sem compras em ${monthLabel(lastKey)}` : `${monthProgress.toFixed(0)}% do gasto de ${monthLabel(lastKey)}`}
        >
          {monthProgress !== null && (
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" aria-hidden>
              <div
                className={`h-full rounded-full ${monthProgress > 100 ? 'bg-orange-500' : 'bg-brand-600 dark:bg-brand-500'}`}
                style={{ width: `${Math.min(100, monthProgress)}%` }}
              />
            </div>
          )}
        </Kpi>
        <Kpi label={`Mês anterior (${monthLabel(lastKey)})`} value={formatCurrency(data.lastMonth)} hint="">
          <div className="mt-1.5">
            {data.monthDelta === null ? (
              <span className={muted}>Sem base para comparar</span>
            ) : (
              <DeltaChip delta={data.monthDelta} suffix={`em ${monthLabel(nowKey)}`} />
            )}
          </div>
        </Kpi>
        <Kpi
          label="Gasto no período"
          value={formatCurrency(data.total)}
          hint={`${data.purchases} compra(s) · média ${formatCurrency(data.avgPerPurchase)}`}
        />
        <Kpi
          label="Economia com ofertas"
          value={formatCurrency(data.savings)}
          hint={data.savingsItems ? `${data.savingsItems} item(ns) com preço normal informado` : 'Itens de encarte com "normal R$"'}
          tone={data.savings > 0 ? 'good' : undefined}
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
            <section className={`${card} flex flex-col`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className={h2}>
                    <TrendingUp className="h-4 w-4 text-brand-600" />
                    Gasto por mês
                  </h2>
                  <p className={muted}>Toque numa barra para ver o total do mês.</p>
                </div>
              </div>
              <div className="mt-16 flex h-52 gap-2 sm:gap-3 xl:h-auto xl:min-h-64 xl:flex-1" role="group" aria-label="Gasto por mês">
                {data.monthBars.map((b, i) => {
                  const active = b.key === shownKey
                  const h = Math.max(b.total > 0 ? 6 : 0, (b.total / maxBar) * 100)
                  const align = data.monthBars.length > 1 && i === 0 ? 'left' : data.monthBars.length > 1 && i === data.monthBars.length - 1 ? 'right' : 'center'
                  return (
                    <button
                      key={b.key}
                      type="button"
                      onClick={() => setActiveMonth(b.key)}
                      onMouseEnter={() => setHoverMonth(b.key)}
                      onMouseLeave={() => setHoverMonth(null)}
                      aria-pressed={b.key === selectedKey}
                      aria-label={`${monthLabel(b.key, true)}: ${formatCurrency(b.total)} em ${b.count} compra(s)`}
                      className="group relative flex h-full min-w-0 flex-1 justify-center focus:outline-none"
                    >
                      <div className="chart-stripes relative h-full w-full max-w-16 rounded-xl group-focus-visible:ring-2 group-focus-visible:ring-brand-500">
                        <div
                          className={`absolute inset-x-0 bottom-0 rounded-xl transition-colors ${
                            active
                              ? 'bg-brand-800 dark:bg-brand-500'
                              : 'bg-brand-200 group-hover:bg-brand-300 dark:bg-brand-900 dark:group-hover:bg-brand-800'
                          }`}
                          style={{ height: `${h}%` }}
                        >
                          {active && <BarBalloon total={b.total} count={b.count} delta={b.delta} align={align} />}
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
              <div className="mt-2 flex gap-2 sm:gap-3" aria-hidden>
                {data.monthBars.map((b) => (
                  <span
                    key={b.key}
                    className={`min-w-0 flex-1 truncate text-center text-[11px] ${
                      b.key === shownKey ? 'font-bold text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {monthLabel(b.key, data.monthBars.length > 6)}
                  </span>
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

            {/* Mercados (tabela compacta) */}
            <section className={card}>
              <h2 className={h2}>
                <Store className="h-4 w-4 text-brand-600" />
                Gasto por mercado
              </h2>
              <table className="mt-2 w-full table-fixed text-xs">
                <thead>
                  <tr className="text-left text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-2 font-semibold">Mercado</th>
                    <th className="w-[5.5rem] py-2 pr-2 text-right font-semibold">Gasto</th>
                    <th className="w-[3.25rem] py-2 pr-2 text-right font-semibold">Compras</th>
                    <th className="w-[5.25rem] py-2 text-right font-semibold">Tendência</th>
                  </tr>
                </thead>
                <tbody>
                  {data.stores.slice(0, 6).map((s) => (
                    <tr key={s.name} className="border-t border-slate-100 dark:border-slate-800">
                      <td className="truncate py-2.5 pr-2 font-semibold text-slate-800 dark:text-slate-100" title={s.name}>
                        {s.name}
                      </td>
                      <td className="py-2.5 pr-2 text-right font-semibold tabular-nums text-slate-900 dark:text-white">{formatCurrency(s.total)}</td>
                      <td className="py-2.5 pr-2 text-right tabular-nums text-slate-600 dark:text-slate-300">{s.count}</td>
                      <td className="py-2.5 text-right">
                        <TrendPill trend={s.trend} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className={`${muted} mt-2`}>Tendência: última compra no mercado comparada com a média das anteriores.</p>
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
                    listVsAvg > 0 ? UP_CHIP : DOWN_CHIP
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

/** Gasto que subiu = laranja (alerta); que caiu = verde. */
const UP_CHIP = 'bg-orange-500/12 text-orange-700 dark:bg-orange-400/15 dark:text-orange-300'
const DOWN_CHIP = 'bg-brand-500/12 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300'
const UP_TEXT = 'text-orange-700 dark:text-orange-300'
const DOWN_TEXT = 'text-brand-700 dark:text-brand-400'

function DeltaChip({ delta, suffix }: { delta: number | null; suffix?: string }) {
  if (delta === null) return null
  const flat = Math.abs(delta) < 0.5
  const up = delta > 0
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold ${
        flat ? 'bg-slate-500/10 text-slate-600 dark:text-slate-300' : up ? UP_CHIP : DOWN_CHIP
      }`}
    >
      {flat ? <Minus className="h-3 w-3" /> : up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
      {pct(delta)}
      {suffix && <span className="font-medium opacity-80">{suffix}</span>}
    </span>
  )
}

function BarBalloon({ total, count, delta, align }: { total: number; count: number; delta: number | null; align: 'left' | 'center' | 'right' }) {
  const pos = align === 'left' ? 'left-0' : align === 'right' ? 'right-0' : 'left-1/2 -translate-x-1/2'
  const arrow = align === 'left' ? 'left-5' : align === 'right' ? 'right-5' : 'left-1/2 -translate-x-1/2'
  return (
    <div className={`pointer-events-none absolute bottom-full z-10 mb-2 ${pos}`}>
      <div className="relative whitespace-nowrap rounded-xl bg-slate-900 px-3 py-2 text-left text-white shadow-lg dark:bg-white dark:text-slate-900">
        <p className="text-sm font-bold tabular-nums leading-tight">{formatCurrency(total)}</p>
        <p className="mt-0.5 flex items-center gap-1.5 text-[10px] font-medium opacity-80">
          {count} compra(s)
          {delta !== null && (
            <span className={`font-bold ${Math.abs(delta) < 0.5 ? '' : delta > 0 ? 'text-orange-300 dark:text-orange-700' : 'text-brand-300 dark:text-brand-700'}`}>
              {pct(delta)}
            </span>
          )}
        </p>
        <span className={`absolute top-full h-2 w-2 -translate-y-1 rotate-45 bg-slate-900 dark:bg-white ${arrow}`} />
      </div>
    </div>
  )
}

function TrendPill({ trend }: { trend: StoreTrend }) {
  const map = {
    up: { label: 'Subindo', cls: UP_CHIP, Icon: ArrowUpRight },
    down: { label: 'Caindo', cls: DOWN_CHIP, Icon: ArrowDownRight },
    flat: { label: 'Estável', cls: 'bg-slate-500/10 text-slate-600 dark:text-slate-300', Icon: Minus },
    new: { label: '1ª compra', cls: 'bg-slate-500/10 text-slate-500 dark:text-slate-400', Icon: null },
  }[trend]
  const { Icon } = map
  return (
    <span className={`inline-flex items-center gap-0.5 whitespace-nowrap rounded-full px-1.5 py-0.5 text-[10px] font-bold ${map.cls}`}>
      {Icon && <Icon className="h-3 w-3" />}
      {map.label}
    </span>
  )
}

function Kpi({ label, value, hint, tone, children }: { label: string; value: string; hint: string; tone?: 'good'; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800/80 dark:bg-card">
      <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
      <p className="text-2xl mt-2 font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">{value}</p>
      {children}
      {hint && <p className={`mt-1 text-xs font-medium ${tone === 'good' ? DOWN_TEXT : 'text-slate-500 dark:text-slate-400'}`}>{hint}</p>}
    </div>
  )
}

function PriceList({ title, rows, up }: { title: string; rows: { name: string; last: number; previous: number; delta: number }[]; up?: boolean }) {
  const tone = up ? UP_TEXT : DOWN_TEXT
  return (
    <div>
      <p className={`mb-2 text-xs font-bold ${tone}`}>{title}</p>
      {rows.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">Nenhum.</p>
      ) : (
        <ul className="space-y-1.5">
          {rows.map((r) => (
            <li key={r.name} className="flex items-center gap-2 text-xs">
              <span className="min-w-0 flex-1 truncate font-medium text-slate-800 dark:text-slate-100">{r.name}</span>
              <span className="shrink-0 tabular-nums text-slate-500 dark:text-slate-400">
                {formatCurrency(r.previous)} → {formatCurrency(r.last)}
              </span>
              <span className={`w-12 shrink-0 text-right font-bold tabular-nums ${tone}`}>{pct(r.delta)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
