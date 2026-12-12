import { useState } from 'react'
import { formatCurrency, getCategoryColor } from '../types/compras'

export interface DonutCategoryEntry {
  category: string
  total: number
  count: number
}

interface CategoryDonutChartProps {
  title: string
  subtitle?: string
  entries: DonutCategoryEntry[]
  selectedCategory: string | null
  onSelectCategory: (category: string | null) => void
}

function polarToCartesian(cx: number, cy: number, radius: number, angleInDegrees: number) {
  const rad = ((angleInDegrees - 90) * Math.PI) / 180
  return { x: cx + radius * Math.cos(rad), y: cy + radius * Math.sin(rad) }
}

function describeSlice(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startAngle: number,
  endAngle: number,
): string {
  const safeEnd = endAngle - startAngle >= 359.9 ? startAngle + 359.9 : endAngle
  const outerStart = polarToCartesian(cx, cy, outerR, safeEnd)
  const outerEnd = polarToCartesian(cx, cy, outerR, startAngle)
  const innerStart = polarToCartesian(cx, cy, innerR, startAngle)
  const innerEnd = polarToCartesian(cx, cy, innerR, safeEnd)
  const largeArc = safeEnd - startAngle <= 180 ? '0' : '1'

  return [
    'M', outerStart.x, outerStart.y,
    'A', outerR, outerR, 0, largeArc, 0, outerEnd.x, outerEnd.y,
    'L', innerStart.x, innerStart.y,
    'A', innerR, innerR, 0, largeArc, 1, innerEnd.x, innerEnd.y,
    'Z',
  ].join(' ')
}

export function CategoryDonutChart({
  title,
  subtitle = 'Clique em uma fatia para destacar e filtrar',
  entries,
  selectedCategory,
  onSelectCategory,
}: CategoryDonutChartProps) {
  const [hovered, setHovered] = useState<string | null>(null)
  const totalValue = entries.reduce((s, e) => s + e.total, 0)
  const useCountBasis = totalValue <= 0
  const totalBasis = useCountBasis
    ? entries.reduce((s, e) => s + e.count, 0)
    : totalValue

  const sorted = [...entries]
    .map((e) => ({
      ...e,
      color: getCategoryColor(e.category),
      percentage:
        totalBasis > 0 ? ((useCountBasis ? e.count : e.total) / totalBasis) * 100 : 0,
    }))
    .sort((a, b) => b.percentage - a.percentage)

  const activeName = selectedCategory ?? hovered
  const activeItem = activeName ? sorted.find((i) => i.category === activeName) ?? null : null

  const cx = 140
  const cy = 140
  const gap = sorted.length > 1 ? 1.8 : 0
  let angle = 0
  const slices = sorted.map((item) => {
    const sweep = (item.percentage / 100) * 360
    const startAngle = angle + gap / 2
    const endAngle = angle + sweep - gap / 2
    const midAngle = angle + sweep / 2
    angle += sweep
    return {
      ...item,
      startAngle,
      endAngle: endAngle > startAngle ? endAngle : startAngle + 0.5,
      midAngle,
    }
  })

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800/80 dark:bg-[#0d1424]">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>
        {selectedCategory && (
          <button
            type="button"
            onClick={() => onSelectCategory(null)}
            className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-300"
          >
            Ver todas
          </button>
        )}
      </div>

      {sorted.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
          Nenhum item para exibir no gráfico.
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex justify-center py-1">
            <div className="relative h-60 w-60 sm:h-68 sm:w-68">
              <svg viewBox="0 0 280 280" className="h-full w-full overflow-visible select-none">
                {slices.map((s) => {
                  const isSelected = selectedCategory === s.category
                  const isHovered = hovered === s.category
                  const isHighlighted = isSelected || (selectedCategory === null && isHovered)
                  const isDimmed =
                    selectedCategory !== null
                      ? !isSelected
                      : hovered !== null && !isHovered

                  const pop = isSelected ? 8 : isHovered ? 4 : 0
                  const midRad = ((s.midAngle - 90) * Math.PI) / 180
                  const tx = Math.cos(midRad) * pop
                  const ty = Math.sin(midRad) * pop

                  return (
                    <path
                      key={s.category}
                      d={describeSlice(
                        cx,
                        cy,
                        isHighlighted ? 74 : 76,
                        isHighlighted ? 124 : 112,
                        s.startAngle,
                        s.endAngle,
                      )}
                      fill={s.color}
                      opacity={isDimmed ? 0.16 : 1}
                      style={{
                        transform: `translate(${tx}px, ${ty}px)`,
                        transition: 'all 240ms cubic-bezier(0.22, 1, 0.36, 1)',
                        filter: isSelected ? `drop-shadow(0 6px 14px ${s.color}55)` : 'none',
                      }}
                      className="cursor-pointer"
                      onMouseEnter={() => setHovered(s.category)}
                      onMouseLeave={() => setHovered(null)}
                      onClick={() => onSelectCategory(isSelected ? null : s.category)}
                    />
                  )
                })}
              </svg>

              <button
                type="button"
                onClick={() => selectedCategory && onSelectCategory(null)}
                className="absolute inset-[27%] flex flex-col items-center justify-center rounded-full px-2 text-center"
              >
                {activeItem ? (
                  <>
                    <span
                      className="mb-1 h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: activeItem.color }}
                    />
                    <span className="line-clamp-2 max-w-[120px] text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      {activeItem.category}
                    </span>
                    <span className="mt-0.5 text-base font-extrabold text-slate-900 dark:text-white">
                      {useCountBasis
                        ? `${activeItem.count} itens`
                        : formatCurrency(activeItem.total)}
                    </span>
                    <span className="mt-0.5 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {activeItem.percentage.toFixed(1).replace('.', ',')}%
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {useCountBasis ? 'Itens' : 'Total'}
                    </span>
                    <span className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
                      {useCountBasis ? `${totalBasis}` : formatCurrency(totalValue)}
                    </span>
                    <span className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {sorted.length} {sorted.length === 1 ? 'categoria' : 'categorias'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>

          <ul className="space-y-2">
            {sorted.map((item) => {
              const isSelected = selectedCategory === item.category
              const isDimmed = selectedCategory !== null && !isSelected
              return (
                <li key={item.category}>
                  <button
                    type="button"
                    onMouseEnter={() => setHovered(item.category)}
                    onMouseLeave={() => setHovered(null)}
                    onClick={() => onSelectCategory(isSelected ? null : item.category)}
                    className={`w-full rounded-xl p-2 text-left transition ${
                      isSelected
                        ? 'bg-slate-100 ring-1 ring-emerald-500/60 dark:bg-slate-800'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    } ${isDimmed ? 'opacity-40 hover:opacity-85' : 'opacity-100'}`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        {item.category}
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {useCountBasis ? `${item.count}x` : formatCurrency(item.total)}{' '}
                        <span className="font-normal text-slate-500 dark:text-slate-400">
                          ({item.percentage.toFixed(0)}%)
                        </span>
                      </span>
                    </div>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
