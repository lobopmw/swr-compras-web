export interface OfferPortal {
  id: string
  name: string
  shortName: string
  subtitle: string
  url: string
  accentColor: string
  badgeText: string
  regionTag: 'Palmas - TO' | 'Nacional' | 'Rio de Janeiro - RJ'
}

export interface NearbyMarket {
  id: string
  name: string
  category: string
  distanceKm: number
  address: string
  lat: number
  lon: number
  mapsUrl: string
  offersSearchUrl: string
}

export const OFFER_PORTALS: OfferPortal[] = [
  {
    id: 'quartetto',
    name: 'Quartetto Supermercados',
    shortName: 'Quartetto',
    subtitle: 'E-commerce e ofertas diárias',
    url: 'https://www.quartetto.com.br',
    accentColor: '#dc2626',
    badgeText: 'E-commerce + Fotos',
    regionTag: 'Palmas - TO',
  },
  {
    id: 'superbig',
    name: 'Super BIG',
    shortName: 'Super BIG',
    subtitle: 'Ofertas e encartes Palmas - TO',
    url: 'https://www.superbig.com.br/ofertas',
    accentColor: '#2563eb',
    badgeText: 'Rede Local TO',
    regionTag: 'Palmas - TO',
  },
  {
    id: 'assai',
    name: 'Assaí Atacadista',
    shortName: 'Assaí Atacadista',
    subtitle: 'Jornal de ofertas oficial',
    url: 'https://www.assai.com.br/ofertas',
    accentColor: '#ea580c',
    badgeText: 'Tabloide Oficial',
    regionTag: 'Nacional',
  },
  {
    id: 'atacadao',
    name: 'Atacadão',
    shortName: 'Atacadão',
    subtitle: 'Folhetos e catálogo online',
    url: 'https://www.atacadao.com.br',
    accentColor: '#16a34a',
    badgeText: 'Folhetos + Loja',
    regionTag: 'Nacional',
  },
  {
    id: 'carrefour',
    name: 'Carrefour',
    shortName: 'Carrefour',
    subtitle: 'Catálogo e promoções nacionais',
    url: 'https://mercado.carrefour.com.br',
    accentColor: '#1d4ed8',
    badgeText: 'Nacional',
    regionTag: 'Nacional',
  },
]

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLon = ((lon2 - lon1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function getBrowserLocation(): Promise<{ lat: number; lon: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocalização não suportada neste navegador.'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      () => reject(new Error('Permissão de localização negada ou indisponível.')),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  })
}

export async function findNearbyMarkets(
  lat: number,
  lon: number,
  radiusMeters = 6000,
): Promise<NearbyMarket[]> {
  const query = `
    [out:json][timeout:12];
    (
      node["shop"~"supermarket|wholesale|convenience"](around:${radiusMeters},${lat},${lon});
      way["shop"~"supermarket|wholesale"](around:${radiusMeters},${lat},${lon});
    );
    out center 40;
  `

  const resp = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
    body: `data=${encodeURIComponent(query)}`,
  })

  if (!resp.ok) {
    throw new Error('Não foi possível consultar mercados próximos no momento.')
  }

  const data = (await resp.json()) as {
    elements?: Array<{
      id: number
      lat?: number
      lon?: number
      center?: { lat: number; lon: number }
      tags?: Record<string, string>
    }>
  }

  const seen = new Set<string>()
  const markets: NearbyMarket[] = []

  for (const el of data.elements ?? []) {
    const name = el.tags?.name?.trim()
    const elLat = el.lat ?? el.center?.lat
    const elLon = el.lon ?? el.center?.lon
    if (!name || elLat === undefined || elLon === undefined) continue

    const key = name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)

    const street = el.tags?.['addr:street'] || ''
    const number = el.tags?.['addr:housenumber'] || ''
    const suburb = el.tags?.['addr:suburb'] || el.tags?.['addr:neighbourhood'] || ''
    const address = [street, number, suburb].filter(Boolean).join(', ') || 'Endereço no mapa'

    const shopType = el.tags?.shop
    const category =
      shopType === 'wholesale'
        ? 'Atacarejo'
        : shopType === 'convenience'
          ? 'Mercadinho'
          : 'Supermercado'

    markets.push({
      id: `osm-${el.id}`,
      name,
      category,
      distanceKm: Math.round(haversineKm(lat, lon, elLat, elLon) * 10) / 10,
      address,
      lat: elLat,
      lon: elLon,
      mapsUrl: `https://www.google.com/maps/dir/?api=1&destination=${elLat},${elLon}`,
      offersSearchUrl: `https://www.google.com/search?q=${encodeURIComponent(`ofertas encarte ${name}`)}`,
    })
  }

  return markets.sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 18)
}
