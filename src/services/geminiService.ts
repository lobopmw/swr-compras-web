import { callGeminiProxy } from './supabaseService'
import {
  inferCategoryFromName,
  PRODUCT_CATEGORIES,
  type ProductCategory,
} from '../types/compras'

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
  /** Quantos produtos diferentes (com preço) aparecem na foto. >1 = parece encarte. */
  productCount: number
}

export interface FlyerOfferExtracted {
  productName: string
  brand: string
  price: number
  /** Condição do preço: "Preço no app", "Leve 3 pague 2", "Cartão da loja"... ou "". */
  condition: string
  category: ProductCategory
  /** [ymin, xmin, ymax, xmax] em 0..1000 sobre a imagem enviada, ou null. */
  box2d: [number, number, number, number] | null
}

export interface FlyerAnalysisResult {
  storeName: string
  offers: FlyerOfferExtracted[]
  /** A imagem (já reduzida) que foi enviada à IA, para recortar os produtos. */
  imageDataUrl: string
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
    'Informe também productCount: quantos produtos DIFERENTES, cada um com seu preço, aparecem na foto (1 se for um produto só; mais de 1 se for um encarte/folheto/prateleira com vários).',
  ].join('\n')

  const parsed = await callGeminiJson(prompt, base64, mimeType, {
    type: 'OBJECT',
    properties: {
      productName: { type: 'STRING' },
      brand: { type: 'STRING' },
      price: { type: 'NUMBER', nullable: true },
      notes: { type: 'STRING' },
      productCount: { type: 'INTEGER' },
    },
    required: ['productName', 'brand', 'productCount'],
  })

  return {
    productName: typeof parsed.productName === 'string' ? parsed.productName.trim() : '',
    brand: typeof parsed.brand === 'string' ? parsed.brand.trim() : '',
    price: typeof parsed.price === 'number' && Number.isFinite(parsed.price) ? parsed.price : null,
    notes: typeof parsed.notes === 'string' ? parsed.notes.trim() : undefined,
    productCount:
      typeof parsed.productCount === 'number' && Number.isFinite(parsed.productCount)
        ? Math.max(1, Math.round(parsed.productCount))
        : 1,
  }
}

const CATEGORY_NAMES = PRODUCT_CATEGORIES.map((c) => c.name)

function toCategory(raw: unknown, productName: string): ProductCategory {
  if (typeof raw === 'string') {
    const found = CATEGORY_NAMES.find((c) => c === raw.trim())
    if (found) return found
  }
  return inferCategoryFromName(productName)
}

function toBox(raw: unknown): [number, number, number, number] | null {
  if (!Array.isArray(raw) || raw.length !== 4) return null
  if (!raw.every((n) => typeof n === 'number' && Number.isFinite(n))) return null
  const clamp = (n: number) => Math.max(0, Math.min(1000, n))
  const [ymin, xmin, ymax, xmax] = (raw as number[]).map(clamp)
  if (ymax <= ymin || xmax <= xmin) return null
  return [ymin, xmin, ymax, xmax]
}

export async function analyzeFlyerPhoto(file: File): Promise<FlyerAnalysisResult> {
  const { base64, mimeType } = await fileToBase64(file)
  const prompt = [
    'Você é um especialista em leitura de encartes/folhetos/banners de ofertas de supermercado no Brasil (Assaí, Atacadão, Quartetto, Super BIG etc.).',
    'Identifique o nome do supermercado (storeName, ou "" se não aparecer) e extraia TODOS os produtos com preço legível, um por um, sem pular nenhum.',
    'Para cada produto retorne:',
    '- productName: nome completo e objetivo, com peso/volume se visível (ex: "Aveia em Flocos Finos 400g").',
    '- brand: marca (ex: "Piracanjuba", "Nestlé"), ou "" se não visível.',
    '- price: preço promocional unitário em reais como número decimal (ex: 6.90). Se houver "DE R$ 7,90 POR R$ 6,90", use o menor preço vigente ("POR").',
    '- condition: condição do preço, se houver (ex: "Preço no app", "Leve 3 pague 2", "No cartão da loja", "A partir de 3 un", "Preço do kg"). Se o encarte mostrar preço normal e preço no app, use o do app em price e escreva "Preço no app (normal R$ X,XX)" em condition. Se não houver condição, "".',
    `- category: uma destas: ${CATEGORY_NAMES.join(', ')}.`,
    '- box_2d: [ymin, xmin, ymax, xmax] inteiros de 0 a 1000 delimitando apenas a FOTO/EMBALAGEM do produto (sem o texto do preço).',
    'Responda estritamente no JSON solicitado.',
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
            condition: { type: 'STRING' },
            category: { type: 'STRING', enum: CATEGORY_NAMES },
            box_2d: { type: 'ARRAY', items: { type: 'INTEGER' } },
          },
          required: ['productName', 'brand', 'price', 'condition', 'category', 'box_2d'],
        },
      },
    },
    required: ['storeName', 'offers'],
  })

  const rawOffers: Array<Record<string, unknown>> = Array.isArray(parsed.offers) ? parsed.offers : []
  const offers: FlyerOfferExtracted[] = rawOffers
    .filter(
      (o) =>
        typeof o.productName === 'string' &&
        o.productName.trim().length > 0 &&
        typeof o.price === 'number' &&
        Number.isFinite(o.price) &&
        o.price > 0,
    )
    .map((o) => {
      const productName = String(o.productName).trim()
      return {
        productName,
        brand: typeof o.brand === 'string' ? o.brand.trim() : '',
        price: Math.round(Number(o.price) * 100) / 100,
        condition: typeof o.condition === 'string' ? o.condition.trim() : '',
        category: toCategory(o.category, productName),
        box2d: toBox(o.box_2d),
      }
    })

  return {
    storeName:
      typeof parsed.storeName === 'string' && parsed.storeName.trim()
        ? parsed.storeName.trim()
        : 'Supermercado',
    offers,
    imageDataUrl: `data:${mimeType};base64,${base64}`,
  }
}
