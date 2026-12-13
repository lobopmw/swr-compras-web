import jsQR from 'jsqr'
import { Camera, CheckCircle2, ImageUp, Loader2, ScanLine, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { BackupItem, BackupSession } from '../types/compras'
import {
  computeImportTotals,
  decodeQrPayload,
  findMatch,
  type ImportRow,
  type TransferItem,
} from '../utils/qrTransfer'

export interface QrImportPlan {
  /** null = criar lista nova com newListName */
  targetSessionId: number | null
  newListName: string
  rows: ImportRow[]
}

interface ScanListQrModalProps {
  isOpen: boolean
  sessions: BackupSession[]
  defaultSessionId: number | null
  items: BackupItem[]
  onClose: () => void
  onConfirm: (plan: QrImportPlan) => void
}

function money(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

type BarcodeDetectorLike = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> }

function makeDetector(): BarcodeDetectorLike | null {
  const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => BarcodeDetectorLike })
    .BarcodeDetector
  if (!BD) return null
  try {
    return new BD({ formats: ['qr_code'] })
  } catch {
    return null
  }
}

async function decodeFromCanvas(
  canvas: HTMLCanvasElement,
  detector: BarcodeDetectorLike | null,
): Promise<string | null> {
  if (detector) {
    try {
      const found = await detector.detect(canvas)
      if (found[0]?.rawValue) return found[0].rawValue
    } catch {
      // cai para o jsQR
    }
  }
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const res = jsQR(img.data, img.width, img.height, { inversionAttempts: 'attemptBoth' })
  return res?.data ?? null
}

export function ScanListQrModal({
  isOpen,
  sessions,
  defaultSessionId,
  items,
  onClose,
  onConfirm,
}: ScanListQrModalProps) {
  const [stage, setStage] = useState<'scan' | 'review'>('scan')
  const [pages, setPages] = useState<Map<number, TransferItem[]>>(new Map())
  const [totalPages, setTotalPages] = useState(0)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [cameraState, setCameraState] = useState<'off' | 'starting' | 'on' | 'denied'>('off')
  const [rows, setRows] = useState<ImportRow[]>([])
  const [target, setTarget] = useState<string>('')
  const [newListName, setNewListName] = useState('Lista recebida')

  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const loopRef = useRef<number | null>(null)
  const detectorRef = useRef<BarcodeDetectorLike | null>(null)
  const busyRef = useRef(false)
  const pagesRef = useRef(pages)
  pagesRef.current = pages

  const stopCamera = useCallback(() => {
    if (loopRef.current) window.clearTimeout(loopRef.current)
    loopRef.current = null
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    setCameraState((s) => (s === 'denied' ? s : 'off'))
  }, [])

  const goReview = useCallback(
    (map: Map<number, TransferItem[]>) => {
      stopCamera()
      const all = [...map.entries()].sort(([a], [b]) => a - b).flatMap(([, list]) => list)
      setRows(all.map((item) => ({ item, selected: true, mode: 'sum' })))
      setStage('review')
    },
    [stopCamera],
  )

  const handleRaw = useCallback(
    (raw: string) => {
      try {
        const decoded = decodeQrPayload(raw)
        setError('')
        const map = new Map(pagesRef.current)
        if (map.has(decoded.page)) {
          setMessage(`QR ${decoded.page} de ${decoded.totalPages} já foi lido. Mostre o próximo.`)
          return
        }
        map.set(decoded.page, decoded.items)
        setPages(map)
        setTotalPages(decoded.totalPages)
        if (map.size >= decoded.totalPages) {
          goReview(map)
        } else {
          setMessage(
            `QR ${decoded.page} de ${decoded.totalPages} lido (${decoded.items.length} itens). Agora leia o próximo.`,
          )
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Não foi possível ler este QR.')
      }
    },
    [goReview],
  )

  const scanFrame = useCallback(async () => {
    const video = videoRef.current
    if (!video || !streamRef.current) return
    if (!busyRef.current && video.readyState >= 2 && video.videoWidth > 0) {
      busyRef.current = true
      try {
        const canvas = canvasRef.current ?? (canvasRef.current = document.createElement('canvas'))
        const scale = Math.min(1, 900 / Math.max(video.videoWidth, video.videoHeight))
        canvas.width = Math.round(video.videoWidth * scale)
        canvas.height = Math.round(video.videoHeight * scale)
        canvas.getContext('2d', { willReadFrequently: true })?.drawImage(video, 0, 0, canvas.width, canvas.height)
        const raw = await decodeFromCanvas(canvas, detectorRef.current)
        if (raw) handleRaw(raw)
      } finally {
        busyRef.current = false
      }
    }
    if (streamRef.current) loopRef.current = window.setTimeout(() => void scanFrame(), 250)
  }, [handleRaw])

  const startCamera = useCallback(async () => {
    setError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraState('denied')
      setError('Este navegador não dá acesso à câmera aqui. Use "Ler de uma foto".')
      return
    }
    setCameraState('starting')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      })
      streamRef.current = stream
      detectorRef.current = makeDetector()
      const video = videoRef.current
      if (video) {
        video.srcObject = stream
        await video.play().catch(() => {})
      }
      setCameraState('on')
      void scanFrame()
    } catch {
      setCameraState('denied')
      setError('Não consegui abrir a câmera (permissão negada ou sem câmera). Use "Ler de uma foto".')
    }
  }, [scanFrame])

  useEffect(() => {
    if (!isOpen) {
      stopCamera()
      return
    }
    setStage('scan')
    setPages(new Map())
    setTotalPages(0)
    setMessage('')
    setError('')
    setRows([])
    setTarget(defaultSessionId ? String(defaultSessionId) : 'new')
    setNewListName('Lista recebida')
    void startCamera()
    return () => stopCamera()
  }, [isOpen]) // eslint-disable-line react-hooks/exhaustive-deps

  async function handleFile(file: File) {
    setError('')
    try {
      const bitmap = await createImageBitmap(file)
      const canvas = document.createElement('canvas')
      const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
      canvas.width = Math.round(bitmap.width * scale)
      canvas.height = Math.round(bitmap.height * scale)
      canvas.getContext('2d', { willReadFrequently: true })?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      const raw = await decodeFromCanvas(canvas, makeDetector())
      if (!raw) {
        setError('Não encontrei um QR Code nessa imagem. Tente uma foto mais nítida e de frente.')
        return
      }
      handleRaw(raw)
    } catch {
      setError('Não consegui abrir essa imagem.')
    }
  }

  const targetItems = useMemo(() => {
    const id = target === 'new' ? null : Number(target)
    return id === null ? [] : items.filter((i) => i.session_id === id)
  }, [items, target])

  const totals = useMemo(
    () =>
      computeImportTotals(
        targetItems.map((i) => ({ ...i, unit: i.unit || 'un', brand: i.brand || '' })),
        rows,
      ),
    [targetItems, rows],
  )

  if (!isOpen) return null

  const readCount = [...pages.values()].reduce((s, l) => s + l.length, 0)
  const selectedCount = rows.filter((r) => r.selected).length

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[94dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl dark:border dark:border-slate-800 dark:bg-[#0d1424] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <ScanLine className="h-5 w-5 text-emerald-500" />
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {stage === 'scan' ? 'Ler QR de outra lista' : 'Conferir antes de adicionar'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {stage === 'scan'
                  ? 'Aponte para o QR mostrado no app ou na web da outra pessoa'
                  : `${rows.length} itens recebidos`}
              </p>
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

        {stage === 'scan' ? (
          <div className="space-y-3 overflow-y-auto p-5">
            <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-slate-950">
              <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
              {cameraState === 'on' && (
                <div className="pointer-events-none absolute inset-[12%] rounded-2xl border-2 border-emerald-400/80" />
              )}
              {cameraState !== 'on' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-sm text-slate-300">
                  {cameraState === 'starting' ? (
                    <Loader2 className="h-6 w-6 animate-spin" />
                  ) : (
                    <>
                      <Camera className="h-8 w-8 text-slate-500" />
                      <button
                        type="button"
                        onClick={() => void startCamera()}
                        className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        Abrir câmera
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {message && (
              <p className="rounded-xl bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                {message}
              </p>
            )}
            {error && <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-500">{error}</p>}

            <div className="grid grid-cols-2 gap-2">
              <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
                <ImageUp className="h-4 w-4" />
                Ler de uma foto/print
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    e.target.value = ''
                    if (f) void handleFile(f)
                  }}
                />
              </label>
              <button
                type="button"
                disabled={pages.size === 0}
                onClick={() => goReview(pages)}
                className="rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-40"
              >
                {pages.size > 0 && totalPages > pages.size
                  ? `Revisar o que li (${pages.size}/${totalPages})`
                  : `Revisar (${readCount} itens)`}
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-3 overflow-y-auto p-5">
              {totalPages > pages.size && (
                <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-600 dark:text-amber-300">
                  Foram lidos {pages.size} de {totalPages} QRs. Os itens dos outros não entram.
                </p>
              )}
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Adicionar na lista
                  <select
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    {sessions.map((s) => (
                      <option key={s.id} value={String(s.id)}>
                        {s.list_name}
                      </option>
                    ))}
                    <option value="new">+ Criar lista nova</option>
                  </select>
                </label>
                {target === 'new' && (
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Nome da nova lista
                    <input
                      value={newListName}
                      onChange={(e) => setNewListName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                    />
                  </label>
                )}
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-500">{selectedCount} selecionados</span>
                <div className="flex gap-3">
                  <button
                    type="button"
                    className="font-semibold text-emerald-600"
                    onClick={() => setRows((r) => r.map((x) => ({ ...x, selected: true })))}
                  >
                    Marcar todos
                  </button>
                  <button
                    type="button"
                    className="font-semibold text-slate-500"
                    onClick={() => setRows((r) => r.map((x) => ({ ...x, selected: false })))}
                  >
                    Desmarcar
                  </button>
                </div>
              </div>

              <ul className="space-y-2">
                {rows.map((row, idx) => {
                  const match = findMatch(
                    targetItems.map((i) => ({ ...i, unit: i.unit || 'un', brand: i.brand || '' })),
                    row.item,
                  )
                  return (
                    <li
                      key={`${row.item.uuid}-${idx}`}
                      className={`rounded-xl border p-3 ${
                        row.selected
                          ? 'border-slate-200 dark:border-slate-700'
                          : 'border-dashed border-slate-200 opacity-60 dark:border-slate-800'
                      }`}
                    >
                      <label className="flex cursor-pointer items-start gap-3">
                        <input
                          type="checkbox"
                          checked={row.selected}
                          onChange={(e) =>
                            setRows((r) => r.map((x, i) => (i === idx ? { ...x, selected: e.target.checked } : x)))
                          }
                          className="mt-1"
                        />
                        {row.item.imageUri && (
                          <img src={row.item.imageUri} alt="" className="h-10 w-10 rounded-lg object-cover" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {row.item.productName}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {[row.item.brand, row.item.category].filter(Boolean).join(' • ')}
                          </p>
                        </div>
                        <div className="shrink-0 text-right text-xs">
                          <p className="text-slate-500">
                            {row.item.quantity} × {money(row.item.price)}
                          </p>
                          <p className="font-bold text-slate-900 dark:text-white">
                            {money(row.item.price * row.item.quantity)}
                          </p>
                        </div>
                      </label>
                      {match && row.selected && (
                        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-amber-500/10 px-2 py-1.5 text-[11px] text-amber-700 dark:text-amber-300">
                          <span>
                            Já tem na lista: {match.quantity} × {money(match.price)}
                          </span>
                          <select
                            value={row.mode}
                            onChange={(e) =>
                              setRows((r) =>
                                r.map((x, i) => (i === idx ? { ...x, mode: e.target.value as ImportRow['mode'] } : x)),
                              )
                            }
                            className="ml-auto rounded-md border border-amber-500/30 bg-white px-1.5 py-0.5 text-[11px] text-slate-700 dark:bg-slate-900 dark:text-slate-200"
                          >
                            <option value="sum">Somar quantidades (fica {match.quantity + row.item.quantity})</option>
                            <option value="separate">Adicionar separado</option>
                          </select>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>

            <div className="border-t border-slate-200 bg-slate-50 px-5 py-3 dark:border-slate-800 dark:bg-slate-900/60">
              <div className="mb-3 grid grid-cols-3 gap-2 text-center">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">Lista hoje</p>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{money(totals.currentTotal)}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">Entrando</p>
                  <p className="text-sm font-bold text-emerald-600">+ {money(totals.incomingTotal)}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">Novo total</p>
                  <p className="text-base font-extrabold text-slate-900 dark:text-white">{money(totals.newTotal)}</p>
                </div>
              </div>
              <button
                type="button"
                disabled={selectedCount === 0 || (target === 'new' && !newListName.trim())}
                onClick={() =>
                  onConfirm({
                    targetSessionId: target === 'new' ? null : Number(target),
                    newListName: newListName.trim() || 'Lista recebida',
                    rows,
                  })
                }
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-40"
              >
                <CheckCircle2 className="h-4 w-4" />
                Adicionar {selectedCount} {selectedCount === 1 ? 'item' : 'itens'}
                {totals.merged > 0 ? ` (${totals.merged} somados)` : ''}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
