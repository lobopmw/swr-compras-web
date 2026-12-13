// Links e mensagem para convidar alguém a instalar o SWR Compras.
export const APP_PAGE_URL = 'https://compras.swrdev.com.br/app/'
export const WEB_APP_URL = 'https://compras.swrdev.com.br/'
export const APK_URL =
  'https://github.com/lobopmw/swr-compras-releases/releases/latest/download/swr-compras.apk'
export const APK_RELEASE_API =
  'https://api.github.com/repos/lobopmw/swr-compras-releases/releases/tags/latest'

export function defaultInviteMessage(name?: string): string {
  const hi = name && name.trim() ? `Oi, ${name.trim().split(/\s+/)[0]}!` : 'Oi!'
  return [
    `${hi} Baixe o SWR Compras, o app de lista de compras:`,
    APP_PAGE_URL,
    '',
    'No Android, toque em "Baixar o app" e siga o passo a passo da página.',
    `No iPhone: abra ${WEB_APP_URL} no Safari, toque em Compartilhar e depois em "Adicionar à Tela de Início" (o passo a passo com imagens está no link acima).`,
    `No computador, use pela web: ${WEB_APP_URL}`,
    '',
    'Depois é só criar sua conta e aguardar a aprovação.',
  ].join('\n')
}

/** Só dígitos, com 55 na frente quando vier só DDD + número. '' se inválido. */
export function normalizeBrPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '').replace(/^0+/, '')
  if (digits.length === 10 || digits.length === 11) return `55${digits}`
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) return digits
  return ''
}

export function whatsappUrl(message: string, phone?: string): string {
  const number = phone ? normalizeBrPhone(phone) : ''
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`
}

export interface ApkReleaseInfo {
  sizeBytes: number
  updatedAt: string
}

export async function fetchApkReleaseInfo(): Promise<ApkReleaseInfo | null> {
  try {
    const resp = await fetch(APK_RELEASE_API, { headers: { Accept: 'application/vnd.github+json' } })
    if (!resp.ok) return null
    const data = await resp.json()
    const asset = Array.isArray(data?.assets)
      ? data.assets.find((a: { name?: string }) => a?.name === 'swr-compras.apk')
      : null
    if (!asset) return null
    return { sizeBytes: Number(asset.size) || 0, updatedAt: asset.updated_at || data.published_at || '' }
  } catch {
    return null
  }
}

export function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(0)} MB`
}
