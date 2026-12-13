export function SwrComprasLogo({ onDark = false }: { onDark?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 via-brand-700 to-brand-800 shadow-sm ring-1 ring-white/15">
        <svg viewBox="0 0 40 40" className="h-6.5 w-6.5" fill="none" aria-hidden="true">
          <path
            d="M8 12H12.5L15.5 24.5H28.5L31.5 15H14"
            stroke="#ffffff"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="17" cy="29.5" r="2.2" fill="#a7f3d0" />
          <circle cx="27" cy="29.5" r="2.2" fill="#a7f3d0" />
        </svg>
      </div>
      <div className="leading-tight">
        <div className="flex items-baseline gap-1">
          <span className={`text-base font-extrabold tracking-tight ${onDark ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
            SWR
          </span>
          <span className={`text-base font-semibold tracking-tight ${onDark ? 'text-brand-300 dark:text-brand-400' : 'text-brand-700 dark:text-brand-400'}`}>
            Compras
          </span>
        </div>
        <p className={`text-[11px] font-medium ${onDark ? 'text-brand-100/85 dark:text-slate-400' : 'text-slate-500 dark:text-slate-400'}`}>
          Listas & Mercado
        </p>
      </div>
    </div>
  )
}
