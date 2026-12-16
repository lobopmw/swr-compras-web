export type ActiveTab = 'lists' | 'markets' | 'history' | 'prices' | 'charts' | 'apps' | 'settings'

export interface ViewTheme {
  title: string
  subtitle: string
  /** Gradiente luminoso de página inteira no modo escuro (mesmo estilo do SWR Finanças). */
  pageBgDark: string
  /** Gradiente suave de página inteira no modo claro. */
  pageBgLight: string
  /** Fundo da sidebar com leve matiz da seção ativa (modo escuro). */
  sidebarBgDark: string
  /** Superfície vidro translúcido dos cards no modo escuro. */
  glassBgDark: string
  /** Superfície mais clara em gradiente para KPIs e cards de destaque (sem azul escuro fixo). */
  tileBgDark: string
  /** Superfície interna translúcida (portais, itens, selects, botões secundários). */
  wellBgDark: string
  /** Borda luminosa sutil dos cards no modo escuro. */
  glassBorderDark: string
  /** Estilo do Hero Card no topo da tela. */
  heroCardClass: string
  /** Bloco quadrado com gradiente e brilho para o ícone do título. */
  heroIconClass: string
  /** Botão principal do Hero Card na cor da tela. */
  ctaClass: string
  /** Item ativo na barra lateral. */
  navActiveClass: string
  /** Caixinha do ícone quando ativo na barra lateral. */
  navIconActiveClass: string
  /** Caixinha do ícone quando inativo na barra lateral. */
  navIconIdleClass: string
}

export const VIEW_THEMES: Record<ActiveTab, ViewTheme> = {
  lists: {
    title: 'Planejamento de Compras',
    subtitle: 'Monte e organize suas listas aqui; finalize a compra no app quando estiver no mercado',
    pageBgDark:
      'radial-gradient(ellipse 85% 65% at 52% 18%, rgba(22,163,74,0.44) 0%, rgba(21,128,61,0.20) 45%, rgba(5,16,12,0.96) 85%), linear-gradient(160deg, #04120c 0%, #082418 50%, #040d09 100%)',
    pageBgLight:
      'radial-gradient(ellipse 85% 65% at 50% 0%, rgba(34,197,94,0.18) 0%, rgba(220,252,231,0.48) 50%, #f4f7f5 100%)',
    sidebarBgDark: '#050e0a',
    glassBgDark: 'rgba(10, 34, 23, 0.58)',
    tileBgDark: 'linear-gradient(145deg, rgba(22, 101, 52, 0.42) 0%, rgba(10, 38, 24, 0.62) 100%)',
    wellBgDark: 'rgba(16, 52, 34, 0.56)',
    glassBorderDark: 'rgba(74, 222, 128, 0.24)',
    heroCardClass:
      'border-emerald-200/80 bg-white/75 dark:border-emerald-400/25 dark:bg-[#072116]/60',
    heroIconClass:
      'bg-gradient-to-br from-emerald-500 to-green-600 text-white shadow-lg shadow-emerald-500/40',
    ctaClass:
      'bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 shadow-emerald-600/35',
    navActiveClass:
      'bg-emerald-500/15 font-semibold text-emerald-700 ring-1 ring-emerald-500/35 dark:bg-emerald-500/18 dark:text-emerald-200',
    navIconActiveClass:
      'bg-gradient-to-br from-emerald-500 to-green-600 text-white shadow-sm shadow-emerald-500/45',
    navIconIdleClass: 'bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
  },
  markets: {
    title: 'Mercados & Ofertas',
    subtitle: 'Encontre lojas próximas, acesse tabloides e extraia ofertas de encartes com IA',
    pageBgDark:
      'radial-gradient(ellipse 85% 65% at 52% 18%, rgba(217,119,6,0.42) 0%, rgba(180,83,9,0.20) 45%, rgba(20,13,5,0.96) 85%), linear-gradient(160deg, #160f06 0%, #281a08 50%, #0f0a04 100%)',
    pageBgLight:
      'radial-gradient(ellipse 85% 65% at 50% 0%, rgba(245,158,11,0.20) 0%, rgba(254,243,199,0.50) 50%, #fffbeb 100%)',
    sidebarBgDark: '#100c06',
    glassBgDark: 'rgba(42, 25, 9, 0.58)',
    tileBgDark: 'linear-gradient(145deg, rgba(146, 64, 14, 0.44) 0%, rgba(56, 30, 10, 0.62) 100%)',
    wellBgDark: 'rgba(66, 36, 12, 0.54)',
    glassBorderDark: 'rgba(251, 191, 36, 0.26)',
    heroCardClass:
      'border-amber-200/80 bg-white/75 dark:border-amber-400/25 dark:bg-[#231709]/60',
    heroIconClass:
      'bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg shadow-amber-500/40',
    ctaClass:
      'bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 shadow-amber-500/35',
    navActiveClass:
      'bg-amber-500/15 font-semibold text-amber-700 ring-1 ring-amber-500/35 dark:bg-amber-500/18 dark:text-amber-200',
    navIconActiveClass:
      'bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-sm shadow-amber-500/45',
    navIconIdleClass: 'bg-amber-500/12 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
  },
  history: {
    title: 'Histórico de Compras',
    subtitle: 'Acompanhe seus gastos anteriores e duplique compras para novas listas',
    pageBgDark:
      'radial-gradient(ellipse 85% 65% at 52% 18%, rgba(2,132,199,0.46) 0%, rgba(3,105,161,0.22) 45%, rgba(6,15,26,0.96) 85%), linear-gradient(160deg, #061321 0%, #092138 50%, #050c16 100%)',
    pageBgLight:
      'radial-gradient(ellipse 85% 65% at 50% 0%, rgba(14,165,233,0.22) 0%, rgba(224,242,254,0.45) 50%, #f0f9ff 100%)',
    sidebarBgDark: '#060d17',
    glassBgDark: 'rgba(10, 28, 48, 0.58)',
    tileBgDark: 'linear-gradient(145deg, rgba(12, 74, 110, 0.46) 0%, rgba(11, 32, 56, 0.64) 100%)',
    wellBgDark: 'rgba(14, 42, 72, 0.54)',
    glassBorderDark: 'rgba(56, 189, 248, 0.25)',
    heroCardClass:
      'border-sky-200/80 bg-white/75 dark:border-sky-400/25 dark:bg-[#091c33]/60',
    heroIconClass:
      'bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-lg shadow-sky-500/40',
    ctaClass:
      'bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-500 hover:to-blue-500 shadow-sky-600/35',
    navActiveClass:
      'bg-sky-500/15 font-semibold text-sky-700 ring-1 ring-sky-500/35 dark:bg-sky-500/18 dark:text-sky-200',
    navIconActiveClass:
      'bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-sm shadow-sky-500/45',
    navIconIdleClass: 'bg-sky-500/12 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400',
  },
  prices: {
    title: 'Preços & Frequentes',
    subtitle: 'Compare o menor, último e preço médio dos produtos que você mais compra',
    pageBgDark:
      'radial-gradient(ellipse 85% 65% at 52% 18%, rgba(147,51,234,0.48) 0%, rgba(107,33,168,0.24) 45%, rgba(14,7,26,0.96) 85%), linear-gradient(160deg, #10071f 0%, #1e0d3a 50%, #0a0514 100%)',
    pageBgLight:
      'radial-gradient(ellipse 85% 65% at 50% 0%, rgba(168,85,247,0.20) 0%, rgba(243,232,255,0.50) 50%, #faf5ff 100%)',
    sidebarBgDark: '#0b0614',
    glassBgDark: 'rgba(30, 14, 54, 0.58)',
    tileBgDark: 'linear-gradient(145deg, rgba(107, 33, 168, 0.42) 0%, rgba(36, 16, 66, 0.64) 100%)',
    wellBgDark: 'rgba(46, 20, 82, 0.54)',
    glassBorderDark: 'rgba(192, 132, 252, 0.26)',
    heroCardClass:
      'border-purple-200/80 bg-white/75 dark:border-purple-400/25 dark:bg-[#1a0d30]/60',
    heroIconClass:
      'bg-gradient-to-br from-purple-500 to-fuchsia-600 text-white shadow-lg shadow-purple-500/45',
    ctaClass:
      'bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-500 hover:to-fuchsia-500 shadow-purple-600/35',
    navActiveClass:
      'bg-purple-500/15 font-semibold text-purple-700 ring-1 ring-purple-500/35 dark:bg-purple-500/20 dark:text-purple-200',
    navIconActiveClass:
      'bg-gradient-to-br from-purple-500 to-fuchsia-600 text-white shadow-sm shadow-purple-500/45',
    navIconIdleClass: 'bg-purple-500/12 text-purple-600 dark:bg-purple-500/15 dark:text-purple-400',
  },
  charts: {
    title: 'Gráficos e métricas',
    subtitle: 'Veja para onde vai o dinheiro: meses, categorias, mercados e preços que mudaram',
    pageBgDark:
      'radial-gradient(ellipse 85% 65% at 52% 18%, rgba(13,148,136,0.46) 0%, rgba(15,118,110,0.22) 45%, rgba(4,18,20,0.96) 85%), linear-gradient(160deg, #041416 0%, #07282c 50%, #030e10 100%)',
    pageBgLight:
      'radial-gradient(ellipse 85% 65% at 50% 0%, rgba(20,184,166,0.20) 0%, rgba(204,251,241,0.45) 50%, #f0fdfa 100%)',
    sidebarBgDark: '#050e10',
    glassBgDark: 'rgba(9, 34, 38, 0.58)',
    tileBgDark: 'linear-gradient(145deg, rgba(17, 94, 89, 0.44) 0%, rgba(10, 38, 42, 0.64) 100%)',
    wellBgDark: 'rgba(14, 52, 56, 0.54)',
    glassBorderDark: 'rgba(45, 212, 191, 0.25)',
    heroCardClass:
      'border-teal-200/80 bg-white/75 dark:border-teal-400/25 dark:bg-[#072124]/60',
    heroIconClass:
      'bg-gradient-to-br from-teal-400 to-cyan-600 text-white shadow-lg shadow-teal-500/40',
    ctaClass:
      'bg-gradient-to-r from-teal-500 to-cyan-600 hover:from-teal-400 hover:to-cyan-500 shadow-teal-500/35',
    navActiveClass:
      'bg-teal-500/15 font-semibold text-teal-700 ring-1 ring-teal-500/35 dark:bg-teal-500/18 dark:text-teal-200',
    navIconActiveClass:
      'bg-gradient-to-br from-teal-400 to-cyan-600 text-white shadow-sm shadow-teal-500/45',
    navIconIdleClass: 'bg-teal-500/12 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400',
  },
  apps: {
    title: 'Apps & Atualização',
    subtitle: 'Atualize o sistema, instale no PC/celular ou baixe os APKs oficiais do ecossistema SWR',
    pageBgDark:
      'radial-gradient(ellipse 85% 65% at 52% 18%, rgba(6,182,212,0.44) 0%, rgba(14,116,144,0.22) 45%, rgba(4,16,22,0.96) 85%), linear-gradient(160deg, #04131a 0%, #072633 50%, #030c12 100%)',
    pageBgLight:
      'radial-gradient(ellipse 85% 65% at 50% 0%, rgba(6,182,212,0.20) 0%, rgba(207,250,254,0.50) 50%, #ecfeff 100%)',
    sidebarBgDark: '#050e14',
    glassBgDark: 'rgba(8, 30, 42, 0.58)',
    tileBgDark: 'linear-gradient(145deg, rgba(14, 116, 144, 0.44) 0%, rgba(8, 36, 52, 0.64) 100%)',
    wellBgDark: 'rgba(12, 46, 64, 0.54)',
    glassBorderDark: 'rgba(34, 211, 238, 0.25)',
    heroCardClass:
      'border-cyan-200/80 bg-white/75 dark:border-cyan-400/25 dark:bg-[#07202c]/60',
    heroIconClass:
      'bg-gradient-to-br from-cyan-400 to-sky-600 text-white shadow-lg shadow-cyan-500/45',
    ctaClass:
      'bg-gradient-to-r from-cyan-500 to-sky-600 hover:from-cyan-400 hover:to-sky-500 shadow-cyan-500/35',
    navActiveClass:
      'bg-cyan-500/15 font-semibold text-cyan-700 ring-1 ring-cyan-500/35 dark:bg-cyan-500/18 dark:text-cyan-200',
    navIconActiveClass:
      'bg-gradient-to-br from-cyan-400 to-sky-600 text-white shadow-sm shadow-cyan-500/45',
    navIconIdleClass: 'bg-cyan-500/12 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-400',
  },
  settings: {
    title: 'Configurações & Dados',
    subtitle: 'Gerencie seu perfil, IA, usuários e convites do sistema em um só lugar',
    pageBgDark:
      'radial-gradient(ellipse 85% 65% at 52% 18%, rgba(99,102,241,0.44) 0%, rgba(67,56,202,0.22) 45%, rgba(9,11,26,0.96) 85%), linear-gradient(160deg, #090b1d 0%, #131838 50%, #060814 100%)',
    pageBgLight:
      'radial-gradient(ellipse 85% 65% at 50% 0%, rgba(99,102,241,0.18) 0%, rgba(224,231,255,0.50) 50%, #eef2ff 100%)',
    sidebarBgDark: '#080a17',
    glassBgDark: 'rgba(18, 22, 52, 0.58)',
    tileBgDark: 'linear-gradient(145deg, rgba(67, 56, 202, 0.44) 0%, rgba(22, 26, 62, 0.64) 100%)',
    wellBgDark: 'rgba(26, 32, 74, 0.54)',
    glassBorderDark: 'rgba(129, 140, 248, 0.26)',
    heroCardClass:
      'border-indigo-200/80 bg-white/75 dark:border-indigo-400/25 dark:bg-[#111633]/60',
    heroIconClass:
      'bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/45',
    ctaClass:
      'bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 shadow-indigo-600/35',
    navActiveClass:
      'bg-indigo-500/15 font-semibold text-indigo-700 ring-1 ring-indigo-500/35 dark:bg-indigo-500/20 dark:text-indigo-200',
    navIconActiveClass:
      'bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm shadow-indigo-500/45',
    navIconIdleClass: 'bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400',
  },
}
