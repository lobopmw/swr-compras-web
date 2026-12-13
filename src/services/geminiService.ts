import { callGeminiProxy } from './supabaseService'

// Chave antiga (versões anteriores guardavam no navegador). Só é lida para
// migrar para o servidor e depois apagada.
const LEGACY_GEMINI_API_KEY_STORAGE = 'swr_compras_web_gemini_api_key_v1'
const GEMINI_MODEL = 'gemini-3.5-flash-lite'

export function takeLegacyGeminiApiKey(): string {
  try {
    return (localStorage.getItem(LEGACY_GEMINI_API_KEY_STORAGE) ?? '').trim()
  } catch {
    return ''
  }
}

export function clearLegacyGeminiApiKey(): void {
  try {
    localStorage.removeItem(LEGACY_GEMINI_API_KEY_STORAGE)
  } catch {
    // ignore
  }
}

export interface ProductAnalysisResult {
  productName: string
  brand: string
  price: number | null
  notes?: string
}

export interface FlyerOfferExtracted {
  productName: string
  brand: string
  price: number
}

export interface FlyerAnalysisResult {
  storeName: string
  offers: FlyerOfferExtracted[]
}

// Fotos de celular podem ter vários MB. Reduz para no máximo 2000 px no lado
// maior (JPEG 85%): continua legível para a IA e o envio fica bem menor.
const MAX_IMAGE_SIDE = 2000

async function shrinkImage(file: File): Promise<{ base64: string; mimeType: string } | null> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return null
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85)
    const commaIdx = dataUrl.indexOf(',')
    if (commaIdx < 0) return null
    return { base64: dataUrl.slice(commaIdx + 1), mimeType: 'image/jpeg' }
  } catch {
    return null
  }
}

export async function fileToBase64(file: File): Promise<{ base64: string; mimeType: string }> {
  const shrunk = await shrinkImage(file)
  if (shrunk) return shrunk
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'))
    reader.onload = () => {
      const result = String(reader.result ?? '')
      const commaIdx = result.indexOf(',')
      const base64 = commaIdx >= 0 ? result.slice(commaIdx + 1) : result
      resolve({ base64, mimeType: file.type || 'image/jpeg' })
    }
    reader.readAsDataURL(file)
  })
}

async function callGeminiJson(prompt: string, base64: string, mimeType: string, schema: unknown) {
  const resp = await callGeminiProxy({
    model: GEMINI_MODEL,
    contents: [
      {
        parts: [
          { text: prompt },
          { inline_data: { mime_type: mimeType, data: base64 } },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.1,
      responseMimeType: 'application/json',
      responseSchema: schema,
    },
  })

  if (!resp.ok) {
    let detail = `Erro HTTP ${resp.status}`
    try {
      const err = await resp.json()
      if (err?.error?.message) detail = err.error.message
    } catch {
      // ignore
    }
    if (resp.status === 401) throw new Error('Sessão expirada. Entre novamente para usar a IA.')
    if (resp.status === 403) throw new Error(detail)
    if (resp.status === 429) {
      throw new Error('Limite de uso da IA atingido. Aguarde um pouco e tente novamente.')
    }
    throw new Error(`Falha ao analisar imagem: ${detail}`)
  }

  const data = await resp.json()
  const rawText: string | undefined = data?.candidates?.[0]?.content?.parts?.[0]?.text
  if (!rawText) throw new Error('A IA não retornou dados legíveis desta imagem.')
  return JSON.parse(rawText)
}

export async function analyzeProductPhoto(file: File): Promise<ProductAnalysisResult> {
  const { base64, mimeType } = await fileToBase64(file)
  const prompt = [
    'Você é um assistente de compras de supermercado no Brasil.',
    'Analise esta foto de produto e/ou etiqueta de preço.',
    'Extraia productName (com peso/volume se visível), brand (ou "") e price (número decimal em reais, ou null se não visível).',
  ].join('\n')

  const parsed = await callGeminiJson(prompt, base64, mimeType, {
    type: 'OBJECT',
    properties: {
      productName: { type: 'STRING' },
      brand: { type: 'STRING' },
      price: { type: 'NUMBER', nullable: true },
      notes: { type: 'STRING' },
    },
    required: ['productName', 'brand'],
  })

  return {
    productName: typeof parsed.productName === 'string' ? parsed.productName.trim() : '',
    brand: typeof parsed.brand === 'string' ? parsed.brand.trim() : '',
    price: typeof parsed.price === 'number' && Number.isFinite(parsed.price) ? parsed.price : null,
    notes: typeof parsed.notes === 'string' ? parsed.notes.trim() : undefined,
  }
}

export async function analyzeFlyerPhoto(file: File): Promise<FlyerAnalysisResult> {
  const { base64, mimeType } = await fileToBase64(file)
  const prompt = [
    'Você é um especialista em leitura de encartes/folhetos de supermercado no Brasil.',
    'Identifique o nome do supermercado (storeName) e extraia todas as ofertas legíveis com productName, brand e price (número decimal em reais).',
    'Retorne apenas produtos com preço numérico válido.',
  ].join('\n')

  const parsed = await callGeminiJson(prompt, base64, mimeType, {
    type: 'OBJECT',
    properties: {
      storeName: { type: 'STRING' },
      offers: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            productName: { type: 'STRING' },
            brand: { type: 'STRING' },
            price: { type: 'NUMBER' },
          },
          required: ['productName', 'brand', 'price'],
        },
      },
    },
    required: ['storeName', 'offers'],
  })

  const offers: FlyerOfferExtracted[] = Array.isArray(parsed.offers)
    ? parsed.offers
        .filter(
          (o: Partial<FlyerOfferExtracted>) =>
            typeof o.productName === 'string' &&
            o.productName.trim().length > 0 &&
            typeof o.price === 'number' &&
            Number.isFinite(o.price) &&
            o.price > 0,
        )
        .map((o: FlyerOfferExtracted) => ({
          productName: o.productName.trim(),
          brand: typeof o.brand === 'string' ? o.brand.trim() : '',
          price: Math.round(o.price * 100) / 100,
        }))
    : []

  return {
    storeName:
      typeof parsed.storeName === 'string' && parsed.storeName.trim()
        ? parsed.storeName.trim()
        : 'Supermercado',
    offers,
  }
}
