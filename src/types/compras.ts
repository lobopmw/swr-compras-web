export type ShoppingEnvironment =
  | 'supermercado'
  | 'papelaria'
  | 'agropecuaria'
  | 'farmacia'
  | 'construcao'
  | 'geral'

export interface EnvironmentMeta {
  id: ShoppingEnvironment
  label: string
  shortLabel: string
  placeSingular: string
  placePlural: string
  defaultStoreName: string
  color: string
  bgClass: string
  textClass: string
  osmShopRegex: string
  osmAmenityRegex?: string
}

export const SHOPPING_ENVIRONMENTS: EnvironmentMeta[] = [
  {
    id: 'supermercado',
    label: 'Supermercado',
    shortLabel: 'Mercado',
    placeSingular: 'supermercado',
    placePlural: 'supermercados',
    defaultStoreName: 'Compra no Mercado',
    color: '#15803d',
    bgClass: 'bg-emerald-100 dark:bg-emerald-950/60',
    textClass: 'text-emerald-800 dark:text-emerald-300',
    osmShopRegex: '^(supermarket|wholesale|convenience)$',
  },
  {
    id: 'papelaria',
    label: 'Papelaria',
    shortLabel: 'Papelaria',
    placeSingular: 'papelaria',
    placePlural: 'papelarias',
    defaultStoreName: 'Compra em Papelaria',
    color: '#7c3aed',
    bgClass: 'bg-violet-100 dark:bg-violet-950/60',
    textClass: 'text-violet-800 dark:text-violet-300',
    osmShopRegex: '^(stationery|books|copyshop|art|computer)$',
  },
  {
    id: 'agropecuaria',
    label: 'Agropecuária',
    shortLabel: 'Agro',
    placeSingular: 'agropecuária',
    placePlural: 'casas agropecuárias',
    defaultStoreName: 'Compra em Agropecuária',
    color: '#b45309',
    bgClass: 'bg-amber-100 dark:bg-amber-950/60',
    textClass: 'text-amber-800 dark:text-amber-300',
    osmShopRegex: '^(agrarian|farm|garden_centre|pet|hardware)$',
    osmAmenityRegex: '^(veterinary)$',
  },
  {
    id: 'farmacia',
    label: 'Farmácia',
    shortLabel: 'Farmácia',
    placeSingular: 'farmácia',
    placePlural: 'farmácias',
    defaultStoreName: 'Compra em Farmácia',
    color: '#dc2626',
    bgClass: 'bg-red-100 dark:bg-red-950/60',
    textClass: 'text-red-800 dark:text-red-300',
    osmShopRegex: '^(chemist|medical_supply|perfumery)$',
    osmAmenityRegex: '^(pharmacy)$',
  },
  {
    id: 'construcao',
    label: 'Construção',
    shortLabel: 'Construção',
    placeSingular: 'loja de construção',
    placePlural: 'lojas de construção',
    defaultStoreName: 'Material de Construção',
    color: '#0369a1',
    bgClass: 'bg-sky-100 dark:bg-sky-950/60',
    textClass: 'text-sky-800 dark:text-sky-300',
    osmShopRegex: '^(doityourself|hardware|paint|electrical|trade|houseware)$',
  },
  {
    id: 'geral',
    label: 'Geral / Outros',
    shortLabel: 'Geral',
    placeSingular: 'estabelecimento',
    placePlural: 'estabelecimentos',
    defaultStoreName: 'Compra Geral',
    color: '#475569',
    bgClass: 'bg-slate-200 dark:bg-slate-800',
    textClass: 'text-slate-700 dark:text-slate-300',
    osmShopRegex: '^(department_store|mall|variety_store|supermarket|general)$',
  },
]

const ENV_MAP: Record<string, EnvironmentMeta> = Object.fromEntries(
  SHOPPING_ENVIRONMENTS.map((e) => [e.id, e]),
)

export function normalizeEnvironment(raw?: string | null): ShoppingEnvironment {
  if (raw && ENV_MAP[raw]) return raw as ShoppingEnvironment
  return 'supermercado'
}

export function getEnvironmentMeta(raw?: string | null): EnvironmentMeta {
  return ENV_MAP[normalizeEnvironment(raw)]
}

export type ProductCategory =
  // Supermercado
  | 'Hortifrúti'
  | 'Açougue e Frios'
  | 'Laticínios'
  | 'Mercearia'
  | 'Padaria'
  | 'Bebidas'
  | 'Limpeza'
  | 'Higiene'
  // Papelaria
  | 'Escrita'
  | 'Cadernos e Papéis'
  | 'Organização'
  | 'Arte e Escolar'
  | 'Informática'
  // Agropecuária
  | 'Rações e Nutrição'
  | 'Sementes e Adubos'
  | 'Veterinária'
  | 'Ferramentas Agro'
  | 'Cercas e Irrigação'
  // Farmácia
  | 'Medicamentos'
  | 'Cuidados Pessoais'
  | 'Suplementos'
  | 'Bebê e Infantil'
  // Construção
  | 'Elétrica'
  | 'Hidráulica'
  | 'Pintura'
  | 'Ferramentas'
  | 'Acabamento'
  // Compartilhado
  | 'Outros'

export type ProductUnit = 'un' | 'kg' | 'L' | 'pct' | 'cx'

export interface BackupSession {
  id: number
  /** Identidade estável entre aparelhos (opcional; gerada na sincronização). */
  uuid?: string | null
  updated_at?: string | null
  list_name: string
  store_name: string
  environment?: ShoppingEnvironment | string | null
  status: 'active' | 'completed' | string
  is_active: number
  created_at: string
  completed_at: string | null
  payments_json: string
  receipt_image_uri?: string | null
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
  // Supermercado
  { name: 'Hortifrúti', color: '#15803d' },
  { name: 'Açougue e Frios', color: '#dc2626' },
  { name: 'Laticínios', color: '#0369a1' },
  { name: 'Mercearia', color: '#b45309' },
  { name: 'Padaria', color: '#c2410c' },
  { name: 'Bebidas', color: '#7c3aed' },
  { name: 'Limpeza', color: '#0f766e' },
  { name: 'Higiene', color: '#be185d' },
  // Papelaria
  { name: 'Escrita', color: '#7c3aed' },
  { name: 'Cadernos e Papéis', color: '#2563eb' },
  { name: 'Organização', color: '#0f766e' },
  { name: 'Arte e Escolar', color: '#ea580c' },
  { name: 'Informática', color: '#334155' },
  // Agropecuária
  { name: 'Rações e Nutrição', color: '#b45309' },
  { name: 'Sementes e Adubos', color: '#15803d' },
  { name: 'Veterinária', color: '#dc2626' },
  { name: 'Ferramentas Agro', color: '#0369a1' },
  { name: 'Cercas e Irrigação', color: '#0f766e' },
  // Farmácia
  { name: 'Medicamentos', color: '#dc2626' },
  { name: 'Cuidados Pessoais', color: '#be185d' },
  { name: 'Suplementos', color: '#15803d' },
  { name: 'Bebê e Infantil', color: '#0284c7' },
  // Construção
  { name: 'Elétrica', color: '#d97706' },
  { name: 'Hidráulica', color: '#0284c7' },
  { name: 'Pintura', color: '#7c3aed' },
  { name: 'Ferramentas', color: '#334155' },
  { name: 'Acabamento', color: '#9a3412' },
  // Compartilhado
  { name: 'Outros', color: '#475569' },
]

export const ENVIRONMENT_CATEGORY_NAMES: Record<
  ShoppingEnvironment,
  ProductCategory[]
> = {
  supermercado: [
    'Hortifrúti',
    'Açougue e Frios',
    'Laticínios',
    'Mercearia',
    'Padaria',
    'Bebidas',
    'Limpeza',
    'Higiene',
    'Outros',
  ],
  papelaria: [
    'Escrita',
    'Cadernos e Papéis',
    'Organização',
    'Arte e Escolar',
    'Informática',
    'Outros',
  ],
  agropecuaria: [
    'Rações e Nutrição',
    'Sementes e Adubos',
    'Veterinária',
    'Ferramentas Agro',
    'Cercas e Irrigação',
    'Outros',
  ],
  farmacia: [
    'Medicamentos',
    'Cuidados Pessoais',
    'Suplementos',
    'Bebê e Infantil',
    'Higiene',
    'Outros',
  ],
  construcao: [
    'Elétrica',
    'Hidráulica',
    'Pintura',
    'Ferramentas',
    'Acabamento',
    'Outros',
  ],
  geral: [
    'Mercearia',
    'Limpeza',
    'Higiene',
    'Organização',
    'Ferramentas',
    'Informática',
    'Outros',
  ],
}

export function getCategoriesForEnvironment(
  env?: ShoppingEnvironment | string | null,
): CategoryMeta[] {
  const normalized = normalizeEnvironment(env)
  const names = ENVIRONMENT_CATEGORY_NAMES[normalized]
  return names
    .map((n) => PRODUCT_CATEGORIES.find((c) => c.name === n))
    .filter((c): c is CategoryMeta => Boolean(c))
}

export const PRODUCT_UNITS: ProductUnit[] = ['un', 'kg', 'L', 'pct', 'cx']

export function getCategoryColor(category?: string | null): string {
  const found = PRODUCT_CATEGORIES.find((c) => c.name === category)
  return found?.color ?? '#475569'
}

export function inferCategoryFromName(
  name: string,
  env?: ShoppingEnvironment | string | null,
): ProductCategory {
  const lower = name.toLowerCase()
  const activeEnv = normalizeEnvironment(env)
  const allowedSet = new Set<ProductCategory>(ENVIRONMENT_CATEGORY_NAMES[activeEnv])

  const rules: { category: ProductCategory; keywords: string[] }[] = [
    // Papelaria
    {
      category: 'Escrita',
      keywords: ['caneta', 'lápis', 'lapis', 'lapiseira', 'borracha', 'apontador', 'marca-texto', 'marca texto', 'corretivo', 'grafite'],
    },
    {
      category: 'Cadernos e Papéis',
      keywords: ['caderno', 'resma', 'papel a4', 'sulfite', 'bloco', 'post-it', 'agenda', 'fichário', 'cartolina', 'envelope'],
    },
    {
      category: 'Organização',
      keywords: ['pasta', 'clipe', 'clips', 'grampeador', 'grampo', 'etiqueta', 'durex', 'fita adesiva', 'prancheta', 'organizador'],
    },
    {
      category: 'Arte e Escolar',
      keywords: ['cola', 'tesoura', 'régua', 'regua', 'lápis de cor', 'giz de cera', 'guache', 'pincel', 'mochila', 'estojo'],
    },
    {
      category: 'Informática',
      keywords: ['pen drive', 'pendrive', 'mouse', 'teclado', 'cabo usb', 'hdmi', 'toner', 'cartucho', 'pilha', 'calculadora'],
    },
    // Agropecuária
    {
      category: 'Rações e Nutrição',
      keywords: ['ração', 'racao', 'sal mineral', 'farelo', 'quirera', 'feno', 'silagem', 'proteinado'],
    },
    {
      category: 'Sementes e Adubos',
      keywords: ['semente', 'adubo', 'fertilizante', 'npk', 'calcário', 'substrato', 'herbicida', 'fungicida', 'ureia'],
    },
    {
      category: 'Veterinária',
      keywords: ['vermífugo', 'vermifugo', 'carrapaticida', 'vacina', 'seringa', 'antipulgas', 'mata bicheira', 'coleira'],
    },
    {
      category: 'Ferramentas Agro',
      keywords: ['enxada', 'foice', 'facão', 'facao', 'pulverizador', 'botina', 'bota', 'roçadeira', 'luva'],
    },
    {
      category: 'Cercas e Irrigação',
      keywords: ['arame', 'mourão', 'mangueira', 'aspersor', 'lona', 'corda', 'tela', 'bebedouro'],
    },
    // Farmácia
    {
      category: 'Medicamentos',
      keywords: ['dipirona', 'paracetamol', 'ibuprofeno', 'dorflex', 'omeprazol', 'antialérgico', 'xarope', 'colírio', 'pomada', 'curativo', 'álcool 70', 'soro'],
    },
    {
      category: 'Suplementos',
      keywords: ['vitamina', 'whey', 'creatina', 'ômega', 'magnésio', 'colágeno', 'melatonina', 'suplemento'],
    },
    {
      category: 'Bebê e Infantil',
      keywords: ['fralda', 'lenço umedecido', 'mamadeira', 'chupeta', 'fórmula', 'aptamil'],
    },
    {
      category: 'Cuidados Pessoais',
      keywords: ['protetor solar', 'hidratante', 'sérum', 'repelente', 'água micelar'],
    },
    // Construção
    {
      category: 'Elétrica',
      keywords: ['fio', 'cabo flexível', 'disjuntor', 'tomada', 'interruptor', 'lâmpada', 'lampada', 'fita isolante', 'extensão', 'led'],
    },
    {
      category: 'Hidráulica',
      keywords: ['cano', 'tubo pvc', 'joelho', 'registro', 'torneira', 'sifão', 'veda rosca', 'cola pvc', 'chuveiro'],
    },
    {
      category: 'Pintura',
      keywords: ['tinta', 'rolo', 'trincha', 'lixa', 'massa corrida', 'selador', 'verniz', 'fita crepe'],
    },
    {
      category: 'Ferramentas',
      keywords: ['martelo', 'chave', 'alicate', 'trena', 'furadeira', 'broca', 'parafuso', 'prego', 'bucha', 'cadeado'],
    },
    {
      category: 'Acabamento',
      keywords: ['cimento', 'argamassa', 'rejunte', 'piso', 'porcelanato', 'silicone', 'fechadura'],
    },
    // Supermercado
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
    if (!allowedSet.has(rule.category)) continue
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
