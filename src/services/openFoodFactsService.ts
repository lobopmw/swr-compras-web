import { inferCategoryFromName, type ProductCategory } from '../types/compras'

export interface OnlineCatalogProduct {
  id: string
  productName: string
  brand: string
  quantityLabel: string
  imageUri: string | null
  category: ProductCategory
}

const IMAGE_CACHE_KEY = 'swr_compras_web_img_cache_v1'
const memoryCache = new Map<string, string | null>()
const inflightRequests = new Map<string, Promise<string | null>>()

function loadDiskCache(): Record<string, string | null> {
  try {
    const raw = localStorage.getItem(IMAGE_CACHE_KEY)
    return raw ? (JSON.parse(raw) as Record<string, string | null>) : {}
  } catch {
    return {}
  }
}

function saveDiskCache(key: string, value: string | null) {
  try {
    const current = loadDiskCache()
    const keys = Object.keys(current)
    if (keys.length > 250) {
      delete current[keys[0]]
    }
    current[key] = value
    localStorage.setItem(IMAGE_CACHE_KEY, JSON.stringify(current))
  } catch {
    // ignore quota error
  }
}

function cleanBrandTag(raw: string | string[] | undefined): string {
  if (!raw) return ''
  const first = Array.isArray(raw) ? raw[0] || '' : raw.split(',')[0] || ''
  const stripped = first.replace(/^[a-z]{2}:/i, '').replace(/-/g, ' ').trim()
  if (!stripped) return ''
  return stripped.charAt(0).toUpperCase() + stripped.slice(1)
}

export async function searchOpenFoodFactsBR(query: string): Promise<OnlineCatalogProduct[]> {
  const clean = query.trim()
  if (clean.length < 2) return []

  const url =
    `https://search.openfoodfacts.org/search?` +
    `q=${encodeURIComponent(clean)}` +
    `&page_size=20&fields=code,product_name,brands,image_small_url,quantity`

  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 7000)

  try {
    const resp = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
    if (!resp.ok) return []

    const text = (await resp.text()).trim()
    if (!text.startsWith('{')) return []

    const data = JSON.parse(text) as {
      hits?: Array<{
        code?: string
        product_name?: string
        brands?: string[] | string
        image_small_url?: string
        quantity?: string
      }>
    }

    if (!Array.isArray(data.hits)) return []

    const sortedHits = [...data.hits].sort((a, b) => {
      const aImg = a.image_small_url ? 2 : 0
      const bImg = b.image_small_url ? 2 : 0
      const aBr = a.code?.startsWith('789') || a.code?.startsWith('790') ? 1 : 0
      const bBr = b.code?.startsWith('789') || b.code?.startsWith('790') ? 1 : 0
      return bImg + bBr - (aImg + aBr)
    })

    const seen = new Set<string>()
    const results: OnlineCatalogProduct[] = []

    for (const p of sortedHits) {
      const name = (p.product_name || '').trim()
      if (name.length < 2) continue

      const brand = cleanBrandTag(p.brands)
      const qty = (p.quantity || '').trim()
      const imageUri = (p.image_small_url || '').trim() || null
      const displayName =
        qty && !name.toLowerCase().includes(qty.toLowerCase()) ? `${name} ${qty}` : name

      const key = `${displayName.toLowerCase()}|${brand.toLowerCase()}`
      if (seen.has(key)) continue
      seen.add(key)

      results.push({
        id: `off-${p.code || results.length}`,
        productName: displayName,
        brand,
        quantityLabel: qty,
        imageUri,
        category: inferCategoryFromName(name),
      })

      if (results.length >= 10) break
    }

    return results
  } catch {
    return []
  } finally {
    window.clearTimeout(timer)
  }
}

export async function lookupRealProductImage(
  productName: string,
  brand?: string,
): Promise<string | null> {
  const key = `${productName.trim().toLowerCase()}|${(brand || '').trim().toLowerCase()}`
  if (!productName.trim()) return null

  if (memoryCache.has(key)) return memoryCache.get(key) ?? null

  const disk = loadDiskCache()
  if (key in disk) {
    memoryCache.set(key, disk[key])
    return disk[key]
  }

  const existingPromise = inflightRequests.get(key)
  if (existingPromise) return existingPromise

  const promise = (async () => {
    const query = brand ? `${productName} ${brand}` : productName
    let results = await searchOpenFoodFactsBR(query)
    if (results.every((r) => !r.imageUri) && brand) {
      results = await searchOpenFoodFactsBR(productName)
    }
    const foundImg = results.find((r) => r.imageUri)?.imageUri ?? null
    memoryCache.set(key, foundImg)
    saveDiskCache(key, foundImg)
    inflightRequests.delete(key)
    return foundImg
  })()

  inflightRequests.set(key, promise)
  return promise
}
