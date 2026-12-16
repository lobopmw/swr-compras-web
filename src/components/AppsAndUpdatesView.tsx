import {
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  QrCode,
  RefreshCw,
  Smartphone,
  SquarePlus,
  Wallet,
} from 'lucide-react'
import { useState } from 'react'
import { QrCode as QrCodeCanvas } from './QrCode'
import { checkForWebUpdateNow, useUpdateAvailable } from '../pwa/pwa'

const COMPRAS_APK_URL =
  'https://github.com/lobopmw/swr-compras-releases/releases/latest/download/swr-compras.apk'
const FINANCAS_APK_URL =
  'https://github.com/lobopmw/swr-financas-releases/releases/latest/download/swr-financas.apk'
const FINANCAS_WEB_URL = 'https://financas.swrdev.com.br/'

interface AppsAndUpdatesViewProps {
  onOpenInstallPwa: () => void
}

export function AppsAndUpdatesView({ onOpenInstallPwa }: AppsAndUpdatesViewProps) {
  const update = useUpdateAvailable()
  const [checking, setChecking] = useState(false)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [showQr, setShowQr] = useState(false)

  async function handleCheckUpdate() {
    if (update.available) {
      update.apply()
      return
    }
    setChecking(true)
    setStatusMsg(null)
    const res = await checkForWebUpdateNow()
    setChecking(false)
    if (res === 'available') {
      setStatusMsg('Nova versão encontrada! Clique em "Aplicar atualização" para recarregar.')
    } else if (res === 'up_to_date') {
      setStatusMsg('Você já está na versão mais recente do SWR Compras.')
    } else {
      setStatusMsg('Use "Forçar recarga limpa" se quiser recarregar os arquivos do servidor.')
    }
  }

  function handleForceReload() {
    if (typeof caches !== 'undefined') {
      void caches
        .keys()
        .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        .finally(() => window.location.reload())
    } else {
      window.location.reload()
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {/* 1. Atualização do App Web / Desktop */}
      <div className="view-glass-tile flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-cyan-500/20 dark:bg-card">
        <div>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-sky-600 text-white shadow-md shadow-cyan-500/30">
                <RefreshCw className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Atualização do Web / Desktop
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-300/80">
                  {update.available
                    ? 'Há uma versão nova pronta para aplicar.'
                    : 'Verifique se existe alguma atualização disponível na nuvem.'}
                </p>
              </div>
            </div>
          </div>

          {statusMsg && (
            <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-emerald-500/15 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {statusMsg}
            </p>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-200/80 pt-4 dark:border-white/10">
          <button
            type="button"
            disabled={checking}
            onClick={() => void handleCheckUpdate()}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-sm transition disabled:opacity-60 ${
              update.available
                ? 'bg-emerald-600 hover:bg-emerald-500'
                : 'bg-gradient-to-r from-cyan-500 to-sky-600 hover:from-cyan-400 hover:to-sky-500'
            }`}
          >
            {checking ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            {update.available
              ? 'Aplicar atualização'
              : checking
                ? 'Verificando...'
                : 'Verificar agora'}
          </button>

          <button
            type="button"
            onClick={onOpenInstallPwa}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:bg-well dark:text-slate-100 dark:hover:bg-white/10"
          >
            <SquarePlus className="h-3.5 w-3.5 text-cyan-400" />
            Instalar no PC / iPhone
          </button>

          <button
            type="button"
            onClick={handleForceReload}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 dark:text-slate-300 dark:hover:bg-white/10"
          >
            Forçar recarga limpa
          </button>
        </div>
      </div>

      {/* 2. Download direto APK — SWR Compras */}
      <div className="view-glass-tile flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-cyan-500/20 dark:bg-card">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-green-600 text-white shadow-md shadow-emerald-500/30">
              <Smartphone className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                SWR Compras — Android (APK)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-300/80">
                Download direto da versão mais recente, sem trocar de tela.
              </p>
            </div>
          </div>
        </div>

        {showQr && (
          <div className="mt-4 flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-well">
            <QrCodeCanvas value={COMPRAS_APK_URL} size={156} />
            <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-300">
              Aponte a câmera do celular para baixar o APK direto
            </p>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-200/80 pt-4 dark:border-white/10">
          <a
            href={COMPRAS_APK_URL}
            download
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:from-emerald-500 hover:to-green-500"
          >
            <Download className="h-3.5 w-3.5" />
            Baixar APK agora
          </a>
          <button
            type="button"
            onClick={() => setShowQr((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:bg-well dark:text-slate-100 dark:hover:bg-white/10"
          >
            <QrCode className="h-3.5 w-3.5 text-cyan-400" />
            {showQr ? 'Ocultar QR Code' : 'Mostrar QR Code'}
          </button>
        </div>
      </div>

      {/* 3. Ecossistema — SWR Finanças */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-cyan-500/20 dark:bg-card lg:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-teal-500 text-white shadow-md shadow-blue-500/25">
              <Wallet className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">SWR Finanças</h2>
              <p className="text-xs text-slate-500 dark:text-slate-300/80">
                Controle financeiro mensal da família sincronizado com a mesma conta
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={FINANCAS_WEB_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:bg-well dark:text-slate-100 dark:hover:bg-white/10"
            >
              Abrir Web
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <a
              href={FINANCAS_APK_URL}
              download
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:from-teal-400 hover:to-cyan-500"
            >
              <Download className="h-3.5 w-3.5" />
              Baixar APK
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}
