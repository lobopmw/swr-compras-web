import { AlertTriangle, CheckCircle2, Trash2, X } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

export type ConfirmTone = 'danger' | 'warning' | 'primary'

export interface ConfirmOptions {
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: ConfirmTone
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>

const ConfirmContext = createContext<ConfirmFn | null>(null)

export function useConfirm(): ConfirmFn {
  const fn = useContext(ConfirmContext)
  if (!fn) {
    throw new Error('useConfirm must be used inside ConfirmProvider')
  }
  return fn
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<ConfirmOptions | null>(null)
  const resolverRef = useRef<((value: boolean) => void) | null>(null)

  const close = useCallback((result: boolean) => {
    const resolve = resolverRef.current
    resolverRef.current = null
    setDialog(null)
    resolve?.(result)
  }, [])

  const confirm = useCallback<ConfirmFn>((options) => {
    // Se já houver um diálogo aberto, resolve o anterior como cancelado.
    if (resolverRef.current) {
      resolverRef.current(false)
      resolverRef.current = null
    }
    setDialog(options)
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve
    })
  }, [])

  useEffect(() => {
    if (!dialog) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        close(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [dialog, close])

  const tone: ConfirmTone = dialog?.tone ?? 'danger'

  const iconWrapClass =
    tone === 'danger'
      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 ring-1 ring-rose-500/25'
      : tone === 'warning'
        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 ring-1 ring-amber-500/25'
        : 'bg-brand-500/15 text-brand-600 dark:text-brand-400 ring-1 ring-brand-500/25'

  const confirmBtnClass =
    tone === 'danger'
      ? 'bg-rose-600 text-white hover:bg-rose-700 focus-visible:ring-rose-500'
      : tone === 'warning'
        ? 'bg-amber-600 text-white hover:bg-amber-700 focus-visible:ring-amber-500'
        : 'bg-brand-600 text-white hover:bg-brand-700 focus-visible:ring-brand-500'

  const Icon = tone === 'danger' ? Trash2 : tone === 'warning' ? AlertTriangle : CheckCircle2

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {dialog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="swr-confirm-title"
          aria-describedby="swr-confirm-message"
          className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => close(false)}
        >
          <div
            className="w-full max-w-md rounded-t-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-card sm:rounded-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3.5">
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconWrapClass}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h3 id="swr-confirm-title" className="text-base font-bold text-slate-900 dark:text-white">
                    {dialog.title}
                  </h3>
                  <button
                    type="button"
                    onClick={() => close(false)}
                    aria-label="Fechar"
                    className="-mr-1 -mt-1 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <p
                  id="swr-confirm-message"
                  className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-slate-300"
                >
                  {dialog.message}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => close(false)}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-well dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {dialog.cancelLabel ?? 'Cancelar'}
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => close(true)}
                className={`inline-flex h-10 items-center justify-center rounded-xl px-4 text-sm font-semibold shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 ${confirmBtnClass}`}
              >
                {dialog.confirmLabel ?? 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  )
}
