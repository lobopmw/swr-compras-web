import {
  getEnvironmentMeta,
  normalizeEnvironment,
  type ShoppingEnvironment,
} from '../types/compras'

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
    accentColor: '#c2410c',
    badgeText: 'Tabloide Oficial',
    regionTag: 'Nacional',
  },
  {
    id: 'atacadao',
    name: 'Atacadão',
    shortName: 'Atacadão',
    subtitle: 'Folhetos e catálogo online',
    url: 'https://www.atacadao.com.br',
    accentColor: '#15803d',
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

export const ENVIRONMENT_OFFER_PORTALS: Record<string, OfferPortal[]> = {
  papelaria: [
    {
      id: 'pap-kalunga',
      name: 'Kalunga Papelaria',
      shortName: 'Kalunga',
      subtitle: 'Ofertas online de papelaria, escolar e escritório',
      url: 'https://www.kalunga.com.br/ofertas',
      accentColor: '#7c3aed',
      badgeText: 'Papelaria Online',
      regionTag: 'Nacional',
    },
    {
      id: 'pap-amazon',
      name: 'Amazon Papelaria',
      shortName: 'Amazon Papelaria',
      subtitle: 'Material escolar, cadernos, canetas e escritório',
      url: 'https://www.amazon.com.br/s?k=papelaria+material+escolar',
      accentColor: '#ea580c',
      badgeText: 'Ofertas',
      regionTag: 'Nacional',
    },
    {
      id: 'pap-ml',
      name: 'Mercado Livre Papelaria',
      shortName: 'ML Papelaria',
      subtitle: 'Promoções em papelaria e suprimentos',
      url: 'https://lista.mercadolivre.com.br/papelaria-ofertas',
      accentColor: '#ca8a04',
      badgeText: 'Promoções',
      regionTag: 'Nacional',
    },
  ],
  agropecuaria: [
    {
      id: 'agro-agroline',
      name: 'Agroline',
      shortName: 'Agroline',
      subtitle: 'Ofertas agropecuárias, veterinária, cercas e nutrição',
      url: 'https://www.agroline.com.br/ofertas',
      accentColor: '#15803d',
      badgeText: 'Agro Online',
      regionTag: 'Nacional',
    },
    {
      id: 'agro-cobasi',
      name: 'Cobasi',
      shortName: 'Cobasi',
      subtitle: 'Rações, jardinagem, sementes e cuidados animais',
      url: 'https://www.cobasi.com.br/ofertas',
      accentColor: '#0f766e',
      badgeText: 'Ofertas',
      regionTag: 'Nacional',
    },
    {
      id: 'agro-petz',
      name: 'Petz',
      shortName: 'Petz',
      subtitle: 'Promoções em rações, antipulgas e acessórios',
      url: 'https://www.petz.com.br/ofertas',
      accentColor: '#2563eb',
      badgeText: 'Promoções',
      regionTag: 'Nacional',
    },
  ],
  farmacia: [
    {
      id: 'far-drogasil',
      name: 'Drogasil',
      shortName: 'Drogasil',
      subtitle: 'Ofertas em medicamentos, dermocosméticos e vitaminas',
      url: 'https://www.drogasil.com.br/ofertas',
      accentColor: '#dc2626',
      badgeText: 'Farmácia',
      regionTag: 'Nacional',
    },
    {
      id: 'far-paguemenos',
      name: 'Pague Menos',
      shortName: 'Pague Menos',
      subtitle: 'Promoções de farmácia, higiene e suplementos',
      url: 'https://www.paguemenos.com.br/ofertas',
      accentColor: '#1d4ed8',
      badgeText: 'Ofertas',
      regionTag: 'Nacional',
    },
    {
      id: 'far-drogariasp',
      name: 'Drogaria São Paulo',
      shortName: 'Drogaria SP',
      subtitle: 'Descontos em saúde, higiene e infantil',
      url: 'https://www.drogariasaopaulo.com.br/ofertas',
      accentColor: '#b91c1c',
      badgeText: 'Promoções',
      regionTag: 'Nacional',
    },
  ],
  construcao: [
    {
      id: 'con-leroy',
      name: 'Leroy Merlin',
      shortName: 'Leroy Merlin',
      subtitle: 'Ofertas de construção, elétrica, hidráulica e pintura',
      url: 'https://www.leroymerlin.com.br/ofertas',
      accentColor: '#15803d',
      badgeText: 'Construção',
      regionTag: 'Nacional',
    },
    {
      id: 'con-telhanorte',
      name: 'Telhanorte',
      shortName: 'Telhanorte',
      subtitle: 'Promoções em pisos, ferramentas e acabamentos',
      url: 'https://www.telhanorte.com.br/ofertas',
      accentColor: '#ea580c',
      badgeText: 'Ofertas',
      regionTag: 'Nacional',
    },
    {
      id: 'con-obramax',
      name: 'Obramax',
      shortName: 'Obramax',
      subtitle: 'Atacarejo da construção com preços de obra',
      url: 'https://www.obramax.com.br/ofertas',
      accentColor: '#0369a1',
      badgeText: 'Atacarejo',
      regionTag: 'Nacional',
    },
  ],
}

export function getOfferPortalsForEnvironment(
  environment?: ShoppingEnvironment | string | null,
): OfferPortal[] {
  const env = normalizeEnvironment(environment)
  if (ENVIRONMENT_OFFER_PORTALS[env]) {
    return ENVIRONMENT_OFFER_PORTALS[env]
  }
  return OFFER_PORTALS
}

export async function findNearbyMarkets(
  lat: number,
  lon: number,
  radiusMeters = 6000,
  environment: ShoppingEnvironment = 'supermercado',
): Promise<NearbyMarket[]> {
  const env = normalizeEnvironment(environment)
  const envMeta = getEnvironmentMeta(env)
  const amenityPart = envMeta.osmAmenityRegex
    ? `node["amenity"~"${envMeta.osmAmenityRegex}"](around:${radiusMeters},${lat},${lon});
       way["amenity"~"${envMeta.osmAmenityRegex}"](around:${radiusMeters},${lat},${lon});`
    : ''
  const query = `
    [out:json][timeout:12];
    (
      node["shop"~"${envMeta.osmShopRegex}"](around:${radiusMeters},${lat},${lon});
      way["shop"~"${envMeta.osmShopRegex}"](around:${radiusMeters},${lat},${lon});
      ${amenityPart}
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
      env !== 'supermercado'
        ? envMeta.label
        : shopType === 'wholesale'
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
