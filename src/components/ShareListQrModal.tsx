import { ChevronLeft, ChevronRight, QrCode as QrIcon, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { BackupItem } from '../types/compras'
import { encodeItemsToQrPages } from '../utils/qrTransfer'
import { QrCode } from './QrCode'

interface ShareListQrModalProps {
  isOpen: boolean
  listName: string
  items: BackupItem[]
  onClose: () => void
}

function money(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export function ShareListQrModal({ isOpen, listName, items, onClose }: ShareListQrModalProps) {
  const [onlyPending, setOnlyPending] = useState(false)
  const [page, setPage] = useState(0)

  useEffect(() => {
    if (isOpen) {
      setOnlyPending(false)
      setPage(0)
    }
  }, [isOpen])

  const chosen = useMemo(() => (onlyPending ? items.filter((i) => !i.checked) : items), [items, onlyPending])
  const pages = useMemo(
    () =>
      encodeItemsToQrPages(
        chosen.map((i) => ({
          uuid: i.uuid || `${i.created_at}-${i.product_name}`,
          productName: i.product_name,
          brand: i.brand || '',
          category: i.category,
          price: Number(i.price) || 0,
          quantity: Number(i.quantity) || 1,
        })),
      ),
    [chosen],
  )
  const total = chosen.reduce((s, i) => s + (Number(i.price) || 0) * (Number(i.quantity) || 0), 0)

  useEffect(() => {
    if (page >= pages.length) setPage(0)
  }, [pages.length, page])

  if (!isOpen) return null
  const current = pages[page]

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl dark:border dark:border-slate-800 dark:bg-[#0d1424] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <QrIcon className="h-5 w-5 text-emerald-500" />
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Compartilhar por QR</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{listName}</p>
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

        <div className="mb-3 flex rounded-xl bg-slate-100 p-1 text-xs font-semibold dark:bg-slate-900">
          {[
            { v: false, label: `Todos (${items.length})` },
            { v: true, label: `Só pendentes (${items.filter((i) => !i.checked).length})` },
          ].map((opt) => (
            <button
              key={String(opt.v)}
              type="button"
              onClick={() => {
                setOnlyPending(opt.v)
                setPage(0)
              }}
              className={`flex-1 rounded-lg px-2 py-1.5 ${
                onlyPending === opt.v
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-500'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {!current ? (
          <p className="py-10 text-center text-sm text-slate-400">Nenhum item para compartilhar.</p>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <QrCode value={current.payload} size={Math.min(400, Math.max(240, window.innerWidth - 72))} />
            <p className="text-center text-sm font-semibold text-slate-700 dark:text-slate-200">
              {chosen.length} {chosen.length === 1 ? 'produto' : 'produtos'} • {money(total)}
            </p>
            {pages.length > 1 && (
              <div className="flex w-full items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={page === 0}
                  onClick={() => setPage((p) => p - 1)}
                  className="rounded-xl border border-slate-200 p-2 disabled:opacity-30 dark:border-slate-700"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="text-center text-xs font-semibold text-amber-600 dark:text-amber-400">
                  QR {page + 1} de {pages.length} ({current.itemCount} itens)
                  <br />
                  <span className="font-normal text-slate-500">
                    Depois que a outra pessoa ler este, avance para o próximo.
                  </span>
                </span>
                <button
                  type="button"
                  disabled={page >= pages.length - 1}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-xl border border-slate-200 p-2 disabled:opacity-30 dark:border-slate-700"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
            <p className="text-center text-[11px] text-slate-500 dark:text-slate-400">
              A outra pessoa lê pelo app (Ler QR Code) ou pela web (Ler QR de outra lista). As fotos dos produtos
              não vão no QR.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
