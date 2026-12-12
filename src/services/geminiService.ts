const GEMINI_API_KEY_STORAGE = 'swr_compras_web_gemini_api_key_v1'
const GEMINI_MODEL = 'gemini-3.5-flash-lite'
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`

export function loadGeminiApiKey(): string {
  try {
    return (localStorage.getItem(GEMINI_API_KEY_STORAGE) ?? '').trim()
  } catch {
    return ''
  }
}

export function saveGeminiApiKey(key: string): void {
  const clean = key.trim()
  if (clean) localStorage.setItem(GEMINI_API_KEY_STORAGE, clean)
  else localStorage.removeItem(GEMINI_API_KEY_STORAGE)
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

export function fileToBase64(file: File): Promise<{ base64: string; mimeType: string }> {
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
  const apiKey = loadGeminiApiKey()
  if (!apiKey) {
    throw new Error(
      'Chave da Gemini API não configurada. Abra Configurações na barra lateral para inserir sua API Key.',
    )
  }

  const resp = await fetch(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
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
    }),
  })

  if (!resp.ok) {
    let detail = `Erro HTTP ${resp.status}`
    try {
      const err = await resp.json()
      if (err?.error?.message) detail = err.error.message
    } catch {
      // ignore
    }
    if (resp.status === 400 || resp.status === 403) {
      throw new Error(`Chave da Gemini API inválida ou sem permissão (${detail}).`)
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
