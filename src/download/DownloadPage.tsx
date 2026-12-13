import { Apple, Download, Globe, ShieldCheck, Smartphone } from 'lucide-react'
import { useEffect, useState } from 'react'
import { QrCode } from '../components/QrCode'
import { SwrComprasLogo } from '../components/SwrComprasLogo'
import { IosInstallSteps, type PwaAccent } from '../pwa/PwaUi'

const PWA_ACCENT: PwaAccent = { btn: 'bg-brand-700 hover:bg-brand-800', text: 'text-brand-400', soft: 'bg-brand-500/15' }
import {
  APK_URL,
  APP_PAGE_URL,
  WEB_APP_URL,
  fetchApkReleaseInfo,
  formatMb,
  type ApkReleaseInfo,
} from '../utils/appInvite'

function detectPlatform(): 'android' | 'ios' | 'desktop' {
  const ua = navigator.userAgent || ''
  if (/android/i.test(ua)) return 'android'
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return 'ios'
  return 'desktop'
}

const STEPS = [
  'Toque em "Baixar o app Android" e espere o download terminar.',
  'Abra o arquivo swr-compras.apk (pela notificação ou na pasta Downloads).',
  'Se aparecer "instalação bloqueada", toque em Configurações e ative "Permitir desta fonte" para o navegador. Depois volte e toque em Instalar.',
  'Se o Play Protect avisar, toque em "Mais detalhes" e "Instalar mesmo assim". O app não é da Play Store, por isso o aviso.',
  'Abra o SWR Compras, crie sua conta e aguarde a aprovação do administrador.',
]

export function DownloadPage() {
  const [platform] = useState(detectPlatform)
  const [info, setInfo] = useState<ApkReleaseInfo | null>(null)

  useEffect(() => {
    void fetchApkReleaseInfo().then(setInfo)
  }, [])

  const updated = info?.updatedAt ? new Date(info.updatedAt).toLocaleDateString('pt-BR') : null

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-6 px-5 py-8">
      <header className="flex items-center justify-between">
        <SwrComprasLogo />
        <a href={WEB_APP_URL} className="text-xs font-semibold text-brand-400 hover:underline">
          Usar pela web
        </a>
      </header>

      <section className="rounded-2xl border border-slate-800 bg-card p-6 shadow-xl">
        <h1 className="text-2xl font-extrabold tracking-tight text-white">Baixe o SWR Compras</h1>
        <p className="mt-1 text-sm text-slate-400">
          Lista de compras com preços, ofertas e encartes, sincronizada entre o celular e a web.
        </p>

        {platform === 'ios' && (
          <p className="mt-4 rounded-xl bg-sky-500/10 px-3 py-2 text-xs text-sky-200">
            No iPhone e no iPad, o SWR Compras é instalado pelo Safari, sem baixar arquivo. Veja os 3 passos logo abaixo.
          </p>
        )}

        <a
          href={APK_URL}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 py-3.5 text-base font-bold text-white shadow-lg shadow-brand-900/40 transition hover:bg-brand-800"
        >
          <Download className="h-5 w-5" />
          Baixar o app Android
        </a>
        <p className="mt-2 text-center text-xs text-slate-500">
          {info ? `Arquivo APK • ${formatMb(info.sizeBytes)}${updated ? ` • atualizado em ${updated}` : ''}` : 'Arquivo APK'}
        </p>

        <a
          href={WEB_APP_URL}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 px-4 py-3 text-sm font-semibold text-slate-200 transition hover:bg-slate-800"
        >
          <Globe className="h-4 w-4" />
          Usar pela web (qualquer aparelho)
        </a>
      </section>

      <section id="iphone" className={`rounded-2xl border border-slate-800 bg-card p-6 ${platform === 'ios' ? '' : 'order-last'}`}>
        <h2 className="mb-1 flex items-center gap-2 text-sm font-bold text-white">
          <Apple className="h-4 w-4 text-brand-400" />
          Como instalar no iPhone ou iPad
        </h2>
        <p className="mb-4 text-xs text-slate-400">
          Abra <b className="text-slate-200">{WEB_APP_URL.replace('https://', '').replace(/\/$/, '')}</b> no <b className="text-slate-200">Safari</b> e siga:
        </p>
        <IosInstallSteps appName="SWR Compras" accent={PWA_ACCENT} />
        <p className="mt-4 flex items-start gap-2 rounded-xl bg-slate-900/70 px-3 py-2 text-xs text-slate-400">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
          Depois é só abrir pelo ícone. Ele abre em tela cheia, funciona sem internet com a última versão salva e se atualiza sozinho.
        </p>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-card p-6">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
          <Smartphone className="h-4 w-4 text-brand-400" />
          Como instalar no Android
        </h2>
        <ol className="space-y-2.5">
          {STEPS.map((step, i) => (
            <li key={i} className="flex gap-3 text-sm text-slate-300">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-500/15 text-xs font-bold text-brand-400">
                {i + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 flex items-start gap-2 rounded-xl bg-slate-900/70 px-3 py-2 text-xs text-slate-400">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
          Depois de instalado, o próprio app avisa e baixa as atualizações (ícone de nuvem).
        </p>
      </section>

      {platform === 'desktop' && (
        <section className="flex flex-col items-center gap-3 rounded-2xl border border-slate-800 bg-card p-6 text-center">
          <h2 className="text-sm font-bold text-white">Está no computador?</h2>
          <QrCode value={APP_PAGE_URL} size={180} />
          <p className="text-xs text-slate-400">Aponte a câmera do celular para abrir esta página nele.</p>
        </section>
      )}

      <footer className="order-last pb-4 text-center text-[11px] text-slate-600">SWR Compras</footer>
    </main>
  )
}
