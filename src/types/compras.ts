export type ProductCategory =
  | 'Hortifrúti'
  | 'Açougue e Frios'
  | 'Laticínios'
  | 'Mercearia'
  | 'Padaria'
  | 'Bebidas'
  | 'Limpeza'
  | 'Higiene'
  | 'Outros'

export type ProductUnit = 'un' | 'kg' | 'L' | 'pct' | 'cx'

export interface BackupSession {
  id: number
  /** Identidade estável entre aparelhos (opcional; gerada na sincronização). */
  uuid?: string | null
  updated_at?: string | null
  list_name: string
  store_name: string
  status: 'active' | 'completed' | string
  is_active: number
  created_at: string
  completed_at: string | null
  payments_json: string
}

export interface BackupItem {
  uuid: string | null
  /** Última alteração (ISO). Usado para decidir conflitos na sincronização. */
  updated_at?: string | null
  session_id: number
  product_name: string
  brand: string
  category: string
  unit: string
  notes: string
  checked: number
  price: number
  quantity: number
  image_uri: string | null
  created_at: string
}

export interface BackupOffer {
  uuid?: string | null
  store_name: string
  product_name: string
  brand: string
  price: number
  image_uri: string | null
  created_at: string
}

export interface LocalBackupSnapshot {
  version: number
  exportedAt: string
  sessions: BackupSession[]
  items: BackupItem[]
  savedOffers: BackupOffer[]
}

export interface CategoryMeta {
  name: ProductCategory
  color: string
}

export const PRODUCT_CATEGORIES: CategoryMeta[] = [
  { name: 'Hortifrúti', color: '#16a34a' },
  { name: 'Açougue e Frios', color: '#dc2626' },
  { name: 'Laticínios', color: '#0284c7' },
  { name: 'Mercearia', color: '#d97706' },
  { name: 'Padaria', color: '#ea580c' },
  { name: 'Bebidas', color: '#7c3aed' },
  { name: 'Limpeza', color: '#0f766e' },
  { name: 'Higiene', color: '#db2777' },
  { name: 'Outros', color: '#64748b' },
]

export const PRODUCT_UNITS: ProductUnit[] = ['un', 'kg', 'L', 'pct', 'cx']

export function getCategoryColor(category?: string | null): string {
  const found = PRODUCT_CATEGORIES.find((c) => c.name === category)
  return found?.color ?? '#64748b'
}

export function inferCategoryFromName(name: string): ProductCategory {
  const lower = name.toLowerCase()
  const rules: { category: ProductCategory; keywords: string[] }[] = [
    {
      category: 'Hortifrúti',
      keywords: [
        'banana', 'maçã', 'maca', 'laranja', 'limão', 'limao', 'tomate', 'cebola',
        'batata', 'alho', 'alface', 'cenoura', 'uva', 'mamão', 'melancia', 'manga',
        'abacate', 'morango', 'couve', 'pepino', 'pimentão', 'mandioca', 'verdura', 'fruta',
      ],
    },
    {
      category: 'Açougue e Frios',
      keywords: [
        'carne', 'frango', 'peito', 'coxa', 'bife', 'picanha', 'alcatra', 'patinho',
        'acém', 'costela', 'linguiça', 'linguica', 'salsicha', 'bacon', 'presunto',
        'mortadela', 'peixe', 'tilápia', 'camarão', 'hambúrguer', 'calabresa', 'moída',
      ],
    },
    {
      category: 'Laticínios',
      keywords: [
        'leite', 'queijo', 'mussarela', 'muçarela', 'requeijão', 'requeijao',
        'iogurte', 'manteiga', 'margarina', 'creme de leite', 'leite condensado', 'ovo', 'ovos',
      ],
    },
    {
      category: 'Padaria',
      keywords: ['pão', 'pao', 'bisnaguinha', 'bolo', 'torrada', 'rosca', 'croissant', 'torta'],
    },
    {
      category: 'Bebidas',
      keywords: [
        'água', 'agua', 'refrigerante', 'coca', 'guaraná', 'guarana', 'suco',
        'cerveja', 'vinho', 'energético', 'chá', 'café', 'cafe',
      ],
    },
    {
      category: 'Limpeza',
      keywords: [
        'detergente', 'sabão', 'sabao', 'amaciante', 'água sanitária', 'desinfetante',
        'esponja', 'multiuso', 'veja', 'alvejante', 'saco de lixo', 'cloro', 'omo', 'ypê',
      ],
    },
    {
      category: 'Higiene',
      keywords: [
        'shampoo', 'condicionador', 'sabonete', 'pasta de dente', 'creme dental',
        'escova', 'papel higiênico', 'desodorante', 'fralda', 'absorvente', 'lenço',
      ],
    },
    {
      category: 'Mercearia',
      keywords: [
        'arroz', 'feijão', 'feijao', 'macarrão', 'macarrao', 'óleo', 'oleo', 'azeite',
        'açúcar', 'acucar', 'sal', 'farinha', 'molho', 'biscoito', 'bolacha', 'cereal', 'aveia',
      ],
    },
  ]

  for (const rule of rules) {
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      return rule.category
    }
  }
  return 'Outros'
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number.isFinite(value) ? value : 0)
}

export function formatShortDate(iso?: string | null): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10)
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date)
}

export function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}
