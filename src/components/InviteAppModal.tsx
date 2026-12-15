import { Check, Copy, Mail, MessageCircle, Send, Share2, Smartphone, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { APP_PAGE_URL, defaultInviteMessage, normalizeBrPhone, whatsappUrl } from '../utils/appInvite'
import { QrCode } from './QrCode'

interface InviteAppModalProps {
  isOpen: boolean
  /** Nome de quem vai receber (para personalizar a mensagem). */
  recipientName?: string
  /** E-mail de quem vai receber (para o botão Enviar por E-mail). */
  recipientEmail?: string
  /** Assunto do e-mail (opcional). */
  emailSubject?: string
  /** Texto de contexto, ex.: "Fulano foi aprovado." */
  headline?: string
  /** Título do diálogo (padrão: "Convidar / enviar app"). */
  title?: string
  /** Mensagem inicial (padrão: convite com o link de download). */
  initialMessage?: string
  onClose: () => void
}

export function InviteAppModal({
  isOpen,
  recipientName,
  recipientEmail,
  emailSubject,
  headline,
  title,
  initialMessage,
  onClose,
}: InviteAppModalProps) {
  const [phone, setPhone] = useState('')
  const [message, setMessage] = useState('')
  const [copied, setCopied] = useState<'link' | 'msg' | null>(null)

  useEffect(() => {
    if (!isOpen) return
    setPhone('')
    setMessage(initialMessage ?? defaultInviteMessage(recipientName))
    setCopied(null)
  }, [isOpen, recipientName, initialMessage])

  if (!isOpen) return null

  const phoneTyped = phone.replace(/\D/g, '').length > 0
  const phoneValid = !phoneTyped || normalizeBrPhone(phone) !== ''
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  async function copy(text: string, what: 'link' | 'msg') {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    setCopied(what)
    window.setTimeout(() => setCopied(null), 2000)
  }

  async function share() {
    try {
      await navigator.share({ title: 'SWR Compras', text: message })
    } catch {
      // cancelado
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl dark:border dark:border-slate-800 dark:bg-card sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-brand-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">{title || 'Convidar / enviar app'}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {headline || 'Envie o link de instalação do SWR Compras'}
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

        <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
          WhatsApp (opcional, com DDD)
        </label>
        <input
          type="tel"
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="(63) 99999-9999"
          className="mb-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <p className={`mb-3 text-[11px] ${phoneValid ? 'text-slate-400' : 'text-rose-400'}`}>
          {phoneValid
            ? 'Não é salvo. Sem número, o WhatsApp deixa você escolher o contato.'
            : 'Número incompleto: use DDD + número.'}
        </p>

        <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
          Mensagem
        </label>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={7}
          className="mb-3 w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        />

        <div className="grid grid-cols-2 gap-2">
          <a
            href={phoneValid ? whatsappUrl(message, phone) : undefined}
            target="_blank"
            rel="noreferrer"
            aria-disabled={!phoneValid}
            className={`col-span-2 inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-bold text-white ${
              phoneValid ? 'bg-[#25D366] hover:brightness-95' : 'pointer-events-none bg-slate-400'
            }`}
          >
            <MessageCircle className="h-4 w-4" />
            Enviar pelo WhatsApp
          </a>
          <a
            href={`mailto:${encodeURIComponent(recipientEmail || '')}?subject=${encodeURIComponent(
              emailSubject || title || 'SWR Compras',
            )}&body=${encodeURIComponent(message)}`}
            className="col-span-2 inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-3 py-2.5 text-sm font-bold text-white hover:bg-sky-700"
          >
            <Mail className="h-4 w-4" />
            Enviar por E-mail{recipientEmail ? ` (${recipientEmail})` : ''}
          </a>
          {canShare ? (
            <button
              type="button"
              onClick={share}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-700 px-3 py-2 text-xs font-semibold text-white hover:bg-brand-800"
            >
              <Share2 className="h-4 w-4" />
              Compartilhar
            </button>
          ) : (
            <button
              type="button"
              onClick={() => copy(message, 'msg')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-700 px-3 py-2 text-xs font-semibold text-white hover:bg-brand-800"
            >
              {copied === 'msg' ? <Check className="h-4 w-4" /> : <Send className="h-4 w-4" />}
              {copied === 'msg' ? 'Copiada!' : 'Copiar mensagem'}
            </button>
          )}
          <button
            type="button"
            onClick={() => copy(APP_PAGE_URL, 'link')}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {copied === 'link' ? <Check className="h-4 w-4 text-brand-600" /> : <Copy className="h-4 w-4" />}
            {copied === 'link' ? 'Link copiado!' : 'Copiar link'}
          </button>
        </div>

        <div className="mt-4 flex flex-col items-center gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-900/60">
          <QrCode value={APP_PAGE_URL} size={160} />
          <p className="text-center text-[11px] text-slate-500 dark:text-slate-400">
            Pessoalmente: peça para apontar a câmera do celular.
            <br />
            <span className="font-mono">{APP_PAGE_URL.replace('https://', '')}</span>
          </p>
        </div>
      </div>
    </div>
  )
}
