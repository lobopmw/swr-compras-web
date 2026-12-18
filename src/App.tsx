import {
  Camera,
  CheckCircle2,
  Circle,
  Copy,
  ExternalLink,
  History,
  ListChecks,
  Loader2,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Navigation,
  Pencil,
  Plus,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  Store,
  Sun,
  Tag,
  Trash2,
  TrendingDown,
  X,
  Smartphone,
  ScanLine,
  QrCode,
  BarChart3,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AdminUsersModal } from './components/AdminUsersModal'
import { useConfirm } from './components/ConfirmDialog'
import { usePendingUsers } from './hooks/usePendingUsers'
import { APP_PAGE_URL, WEB_APP_URL } from './utils/appInvite'
import { InviteAppModal } from './components/InviteAppModal'
import { ChartsPage } from './components/ChartsPage'
import { SavedOffersPanel } from './components/SavedOffersPanel'
import { InstallAppModal, InstallHint, PwaStatusBanners, type PwaAccent } from './pwa/PwaUi'
import { useUpdateAvailable } from './pwa/pwa'
import { AppsAndUpdatesView } from './components/AppsAndUpdatesView'
import { SystemHubView } from './components/SystemHubView'
import { ShareListQrModal } from './components/ShareListQrModal'
import { ScanListQrModal, type QrImportPlan } from './components/ScanListQrModal'
import { applyQrImport } from './utils/qrTransfer'
import { AuthGateScreen } from './components/AuthGateScreen'
import { CategoryDonutChart, type DonutCategoryEntry } from './components/CategoryDonutChart'
import {
  FlyerProductsModal,
  type FlyerProductDraft,
} from './components/FlyerProductsModal'
import { ItemModal } from './components/ItemModal'
import {
  ListToolbar,
  type ItemSort,
  type ItemStatusFilter,
} from './components/ListToolbar'
import { NewListModal } from './components/NewListModal'
import { ProductAvatar } from './components/ProductAvatar'
import { ProfileModal } from './components/ProfileModal'
import { SettingsModal } from './components/SettingsModal'
import { SwrComprasLogo } from './components/SwrComprasLogo'
import { VIEW_THEMES, type ActiveTab } from './theme/viewThemes'
import {
  analyzeFlyerPhoto,
  clearLegacyGeminiApiKey,
  takeLegacyGeminiApiKey,
} from './services/geminiService'
import {
  findNearbyMarkets,
  getBrowserLocation,
  getOfferPortalsForEnvironment,
  type NearbyMarket,
} from './services/storesService'
import {
  downloadComprasCloudBackup,
  getComprasCloudUpdatedAt,
  loadComprasSyncBase,
  putComprasCloudBackup,
  saveComprasSyncBase,
  fetchMyProfile,
  getStoredAuthSession,
  loadAvatar,
  loadLocalSnapshot,
  loadTheme,
  saveAvatar,
  saveLocalSnapshot,
  saveTheme,
  signOutAccount,
  updateMyFullName,
  type AuthSession,
  setMyGeminiKey,
} from './services/supabaseService'
import {
  formatCurrency,
  formatShortDate,
  generateUuid,
  getCategoryColor,
  getEnvironmentMeta,
  inferCategoryFromName,
  normalizeEnvironment,
  type BackupItem,
  type BackupOffer,
  type BackupSession,
  type LocalBackupSnapshot,
  type ShoppingEnvironment,
} from './types/compras'
import { cropProductsFromFlyer } from './utils/imageCrop'
import { runSync, snapshotFingerprint, type SyncIO } from './services/syncMerge'

const PWA_ACCENT: PwaAccent = {
  btn: 'bg-brand-700 hover:bg-brand-800',
  text: 'text-brand-700 dark:text-brand-400',
  soft: 'bg-brand-500/15',
}

export default function App() {
  const confirm = useConfirm()
  const [authSession, setAuthSession] = useState<AuthSession | null>(getStoredAuthSession)
  const [authChecking, setAuthChecking] = useState<boolean>(() => {
    const stored = getStoredAuthSession()
    return Boolean(stored && !stored.profile?.isActive)
  })
  const [snapshot, setSnapshot] = useState<LocalBackupSnapshot>(loadLocalSnapshot)
  const [theme, setTheme] = useState<'light' | 'dark'>(loadTheme)
  const [avatarDataUrl, setAvatarDataUrl] = useState<string>(loadAvatar)

  const [activeTab, setActiveTab] = useState<ActiveTab>('lists')
  const [selectedSessionId, setSelectedSessionId] = useState<number | null>(null)
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)
  const [selectedHistoryId, setSelectedHistoryId] = useState<number | null>(null)
  const [viewingReceipt, setViewingReceipt] = useState<{ uri: string; title: string } | null>(null)
  const [receiptZoom, setReceiptZoom] = useState(1)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<ItemStatusFilter>('all')
  const [brandFilter, setBrandFilter] = useState<string | null>(null)
  const [onlyDeals, setOnlyDeals] = useState(false)
  const [itemSort, setItemSort] = useState<ItemSort>('category')
  // Desfazer remoções em massa: guarda os itens removidos por alguns segundos.
  const [undoState, setUndoState] = useState<{ label: string; removed: BackupItem[] } | null>(
    null,
  )
  const undoTimerRef = useRef<number | null>(null)

  // Mercados próximos + Análise de encarte
  const [nearbyMarkets, setNearbyMarkets] = useState<NearbyMarket[]>([])
  const [loadingMarkets, setLoadingMarkets] = useState(false)
  const [marketsError, setMarketsError] = useState('')
  const [analyzingFlyer, setAnalyzingFlyer] = useState(false)
  const [flyerReview, setFlyerReview] = useState<{
    storeName: string
    products: FlyerProductDraft[]
  } | null>(null)

  const [isItemModalOpen, setIsItemModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<BackupItem | null>(null)
  const [isNewListOpen, setIsNewListOpen] = useState(false)
  const [editingListSession, setEditingListSession] = useState<BackupSession | null>(null)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false)
  const [isInviteOpen, setIsInviteOpen] = useState(false)
  const [isInstallOpen, setIsInstallOpen] = useState(false)
  const [isShareQrOpen, setIsShareQrOpen] = useState(false)
  const [isScanQrOpen, setIsScanQrOpen] = useState(false)
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const pwaUpdate = useUpdateAvailable()
  const [toast, setToast] = useState<string | null>(null)

  const flyerInputRef = useRef<HTMLInputElement>(null)
  const initialPullDoneRef = useRef(false)
  // Sincronização com a nuvem (mesclagem; nunca sobrescreve às cegas)
  const snapshotRef = useRef(snapshot)
  const syncRunningRef = useRef(false)
  const syncPendingRef = useRef(false)

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev))
    }, 3600)
  }, [])

  useEffect(() => {
    saveTheme(theme)
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  useEffect(() => {
    saveAvatar(avatarDataUrl)
  }, [avatarDataUrl])

  useEffect(() => {
    saveLocalSnapshot(snapshot)
  }, [snapshot])

  useEffect(() => {
    if (!authSession) {
      setAuthChecking(false)
      return
    }
    let cancelled = false
    fetchMyProfile(authSession)
      .then((profile) => {
        if (!cancelled) setAuthSession((prev) => (prev ? { ...prev, profile } : null))
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setAuthChecking(false)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const isAuthorized = Boolean(authSession && authSession.profile?.isActive)
  const isAdmin = isAuthorized && authSession?.profile?.role === 'admin'
  const { pendingCount, refreshPending } = usePendingUsers(authSession, isAdmin, (newOnes) => {
    const who = newOnes.length === 1 ? newOnes[0].fullName || newOnes[0].email : `${newOnes.length} pessoas`
    showToast(`Nova solicitação de acesso: ${who}. Veja em Usuários (Admin).`)
  })
  // A IA roda no servidor (Edge Function gemini-proxy): basta estar logado e aprovado.
  const hasGeminiKey = isAuthorized

  // Migração: chave antiga guardada no navegador vai para o servidor e é apagada daqui.
  useEffect(() => {
    if (!isAuthorized || !authSession) return
    const legacyKey = takeLegacyGeminiApiKey()
    if (!legacyKey) return
    setMyGeminiKey(authSession, legacyKey)
      .then(() => clearLegacyGeminiApiKey())
      .catch(() => {})
  }, [isAuthorized, authSession])

  useEffect(() => {
    snapshotRef.current = snapshot
  }, [snapshot])

  const runCloudSync = useCallback(async () => {
    // Sempre a sessão mais recente salva (o token pode ter sido renovado).
    const auth = getStoredAuthSession()
    if (!auth || !auth.profile?.isActive) return
    if (syncRunningRef.current) {
      syncPendingRef.current = true
      return
    }
    syncRunningRef.current = true
    const userId = auth.userId
    const io: SyncIO = {
      getRemoteUpdatedAt: () => getComprasCloudUpdatedAt(auth),
      getRemote: async () => {
        const res = await downloadComprasCloudBackup(auth)
        return { exists: res.found, updatedAt: res.updatedAt, snapshot: res.snapshot }
      },
      putRemote: (snap, expected) =>
        putComprasCloudBackup(auth, snap as LocalBackupSnapshot, expected),
      getLocal: async () => snapshotRef.current,
      applyLocal: async (snap, expectedFp) => {
        if (snapshotFingerprint(snapshotRef.current) !== expectedFp) return false
        const next = snap as LocalBackupSnapshot
        snapshotRef.current = next
        setSnapshot(next)
        return true
      },
      getBase: async () => loadComprasSyncBase(userId),
      setBase: async (snap, at) => saveComprasSyncBase(userId, snap as LocalBackupSnapshot, at),
    }
    try {
      do {
        syncPendingRef.current = false
        await runSync(io)
      } while (syncPendingRef.current)
    } catch {
      // sem rede ou conflito persistente: tenta de novo no próximo ciclo
    } finally {
      syncRunningRef.current = false
    }
  }, [])

  // Sincroniza ao entrar, ao voltar para a aba e a cada 15s
  useEffect(() => {
    if (!isAuthorized || !authSession) return
    initialPullDoneRef.current = true
    void runCloudSync()

    const tick = () => {
      if (document.visibilityState === 'visible') void runCloudSync()
    }
    window.addEventListener('focus', tick)
    document.addEventListener('visibilitychange', tick)
    const interval = window.setInterval(tick, 15_000)
    return () => {
      window.removeEventListener('focus', tick)
      document.removeEventListener('visibilitychange', tick)
      window.clearInterval(interval)
    }
  }, [isAuthorized, authSession?.userId, runCloudSync]) // eslint-disable-line react-hooks/exhaustive-deps

  // Depois de qualquer alteração local: sincroniza (baixa, mescla e envia)
  useEffect(() => {
    if (!isAuthorized || !initialPullDoneRef.current) return
    const timer = window.setTimeout(() => void runCloudSync(), 1200)
    return () => window.clearTimeout(timer)
  }, [snapshot, isAuthorized, runCloudSync])

  const activeSessions = useMemo(
    () =>
      snapshot.sessions
        .filter((s) => s.status !== 'completed')
        .sort((a, b) => b.is_active - a.is_active || b.id - a.id),
    [snapshot.sessions],
  )

  const completedSessions = useMemo(
    () =>
      snapshot.sessions
        .filter((s) => s.status === 'completed')
        .sort((a, b) =>
          (b.completed_at || b.created_at).localeCompare(a.completed_at || a.created_at),
        ),
    [snapshot.sessions],
  )

  const currentSession: BackupSession | null = useMemo(() => {
    if (selectedSessionId !== null) {
      const found = activeSessions.find((s) => s.id === selectedSessionId)
      if (found) return found
    }
    return activeSessions[0] ?? null
  }, [activeSessions, selectedSessionId])

  const currentSessionItems = useMemo(() => {
    if (!currentSession) return []
    return snapshot.items
      .filter((it) => it.session_id === currentSession.id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
  }, [snapshot.items, currentSession])

  const brandOptions = useMemo(() => {
    const set = new Set<string>()
    for (const it of currentSessionItems) {
      const b = (it.brand || '').trim()
      if (b) set.add(b)
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }, [currentSessionItems])

  const filteredCurrentItems = useMemo(() => {
    const lineTotal = (it: BackupItem) => (Number(it.price) || 0) * (Number(it.quantity) || 1)
    const list = currentSessionItems.filter((it) => {
      if (selectedCategory && (it.category || 'Outros') !== selectedCategory) return false
      if (statusFilter === 'pending' && it.checked) return false
      if (statusFilter === 'checked' && !it.checked) return false
      if (brandFilter && (it.brand || '').trim() !== brandFilter) return false
      if (onlyDeals && !(it.notes || '').trim()) return false
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase()
        return (
          it.product_name.toLowerCase().includes(q) ||
          (it.brand || '').toLowerCase().includes(q) ||
          (it.category || '').toLowerCase().includes(q)
        )
      }
      return true
    })
    const byName = (a: BackupItem, b: BackupItem) =>
      a.product_name.localeCompare(b.product_name, 'pt-BR')
    switch (itemSort) {
      case 'name':
        return [...list].sort(byName)
      case 'priceAsc':
        return [...list].sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0))
      case 'priceDesc':
        return [...list].sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0))
      case 'totalDesc':
        return [...list].sort((a, b) => lineTotal(b) - lineTotal(a))
      default:
        return list
    }
  }, [
    currentSessionItems,
    selectedCategory,
    searchTerm,
    statusFilter,
    brandFilter,
    onlyDeals,
    itemSort,
  ])

  const filteredTotal = useMemo(
    () =>
      filteredCurrentItems.reduce(
        (s, it) => s + (Number(it.price) || 0) * (Number(it.quantity) || 1),
        0,
      ),
    [filteredCurrentItems],
  )
  const checkedCount = useMemo(
    () => currentSessionItems.filter((it) => it.checked).length,
    [currentSessionItems],
  )
  const hasActiveFilters =
    selectedCategory !== null ||
    statusFilter !== 'all' ||
    brandFilter !== null ||
    onlyDeals ||
    itemSort !== 'category' ||
    searchTerm.trim() !== ''

  function clearItemFilters() {
    setSelectedCategory(null)
    setStatusFilter('all')
    setBrandFilter(null)
    setOnlyDeals(false)
    setItemSort('category')
    setSearchTerm('')
  }

  // Agrupa itens filtrados por categoria para evitar listão gigante
  const groupedItemsByCategory = useMemo(() => {
    // Com outra ordenação, mostra tudo num bloco só, na ordem escolhida.
    if (itemSort !== 'category') {
      return filteredCurrentItems.length > 0
        ? ([['Itens', filteredCurrentItems]] as [string, BackupItem[]][])
        : []
    }
    const map = new Map<string, BackupItem[]>()
    for (const item of filteredCurrentItems) {
      const cat = item.category || 'Outros'
      const list = map.get(cat) ?? []
      list.push(item)
      map.set(cat, list)
    }
    return Array.from(map.entries()).sort((a, b) => b[1].length - a[1].length)
  }, [filteredCurrentItems, itemSort])

  const activeListStats = useMemo(() => {
    let total = 0
    for (const it of currentSessionItems) {
      total += (Number(it.price) || 0) * (Number(it.quantity) || 1)
    }
    return {
      total,
      totalItems: currentSessionItems.length,
      categoriesCount: new Set(currentSessionItems.map((i) => i.category || 'Outros')).size,
    }
  }, [currentSessionItems])

  const currentListCategoryEntries: DonutCategoryEntry[] = useMemo(() => {
    const map = new Map<string, { total: number; count: number }>()
    for (const it of currentSessionItems) {
      const cat = it.category || 'Outros'
      const prev = map.get(cat) ?? { total: 0, count: 0 }
      prev.total += (Number(it.price) || 0) * (Number(it.quantity) || 1)
      prev.count += 1
      map.set(cat, prev)
    }
    return Array.from(map.entries()).map(([category, v]) => ({
      category,
      total: v.total,
      count: v.count,
    }))
  }, [currentSessionItems])

  const historySummary = useMemo(() => {
    const completedIds = new Set(completedSessions.map((s) => s.id))
    let totalSpent = 0
    const bySession = new Map<number, { total: number; count: number }>()
    const byCategory = new Map<string, { total: number; count: number }>()

    for (const it of snapshot.items) {
      if (!completedIds.has(it.session_id)) continue
      const lineTotal = (Number(it.price) || 0) * (Number(it.quantity) || 1)
      totalSpent += lineTotal
      const sPrev = bySession.get(it.session_id) ?? { total: 0, count: 0 }
      sPrev.total += lineTotal
      sPrev.count += 1
      bySession.set(it.session_id, sPrev)

      const cat = it.category || 'Outros'
      const cPrev = byCategory.get(cat) ?? { total: 0, count: 0 }
      cPrev.total += lineTotal
      cPrev.count += 1
      byCategory.set(cat, cPrev)
    }

    return {
      totalSpent,
      bySession,
      categoryEntries: Array.from(byCategory.entries()).map(([category, v]) => ({
        category,
        total: v.total,
        count: v.count,
      })),
    }
  }, [completedSessions, snapshot.items])

  const monitoredPrices = useMemo(() => {
    const map = new Map<
      string,
      {
        productName: string
        brand: string
        category: string
        imageUri: string | null
        prices: number[]
        latestPrice: number
      }
    >()

    const sortedItems = [...snapshot.items].sort((a, b) =>
      b.created_at.localeCompare(a.created_at),
    )

    for (const it of sortedItems) {
      if (!it.price || it.price <= 0) continue
      const key = `${it.product_name.trim().toLowerCase()}|${(it.brand || '').trim().toLowerCase()}`
      const existing = map.get(key)
      if (!existing) {
        map.set(key, {
          productName: it.product_name,
          brand: it.brand || '',
          category: it.category || 'Outros',
          imageUri: it.image_uri ?? null,
          prices: [it.price],
          latestPrice: it.price,
        })
      } else {
        existing.prices.push(it.price)
        if (!existing.imageUri && it.image_uri) existing.imageUri = it.image_uri
      }
    }

    return Array.from(map.values())
      .map((entry) => ({
        ...entry,
        minPrice: Math.min(...entry.prices),
        maxPrice: Math.max(...entry.prices),
        avgPrice: entry.prices.reduce((s, p) => s + p, 0) / entry.prices.length,
        count: entry.prices.length,
      }))
      .sort((a, b) => b.count - a.count)
  }, [snapshot.items])

  async function handleLocateMarkets() {
    setLoadingMarkets(true)
    setMarketsError('')
    try {
      const { lat, lon } = await getBrowserLocation()
      const found = await findNearbyMarkets(
        lat,
        lon,
        6000,
        normalizeEnvironment(currentSession?.environment),
      )
      setNearbyMarkets(found)
      if (found.length === 0) {
        setMarketsError('Nenhum supermercado encontrado num raio de 6 km.')
      }
    } catch (err) {
      setMarketsError(err instanceof Error ? err.message : 'Erro ao localizar mercados.')
    } finally {
      setLoadingMarkets(false)
    }
  }

  /** Lê um encarte com a IA, recorta a foto de cada produto e abre a revisão. */
  async function processFlyerFile(file: File) {
    setAnalyzingFlyer(true)
    try {
      const result = await analyzeFlyerPhoto(file)
      if (result.offers.length === 0) {
        showToast('Nenhum produto com preço legível foi encontrado neste encarte.')
        return
      }
      const crops = await cropProductsFromFlyer(
        result.imageDataUrl,
        result.offers.map((o) => o.box2d),
      )
      result.offers.forEach((o, i) => {
        if (!o.box2d) console.warn('[encarte] produto sem caixa da IA:', o.productName)
        else if (!crops[i]) console.warn('[encarte] recorte falhou:', o.productName, o.box2d)
      })
      setFlyerReview({
        storeName: result.storeName,
        products: result.offers.map((o, i) => ({
          productName: o.productName,
          brand: o.brand,
          price: o.price,
          condition: o.condition,
          category: o.category,
          quantity: 1,
          imageUri: crops[i] ?? null,
        })),
      })
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao analisar encarte.')
    } finally {
      setAnalyzingFlyer(false)
    }
  }

  async function handleFlyerUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    await processFlyerFile(file)
  }

  /** Itens de encarte/banner viram ofertas (sem repetir a mesma oferta já salva). */
  function flyerDraftsToNewOffers(
    drafts: FlyerProductDraft[],
    storeName: string,
    existing: BackupOffer[],
    nowIso: string,
  ): BackupOffer[] {
    const keyOf = (o: Pick<BackupOffer, 'store_name' | 'product_name' | 'brand' | 'price'>) =>
      `${o.store_name.trim().toLowerCase()}|${o.product_name.trim().toLowerCase()}|${(o.brand || '').trim().toLowerCase()}|${Number(o.price).toFixed(2)}`
    const seen = new Set(existing.map(keyOf))
    const out: BackupOffer[] = []
    for (const d of drafts) {
      if (!d.productName.trim() || !(d.price > 0)) continue
      const offer: BackupOffer = {
        store_name: storeName,
        product_name: d.condition ? `${d.productName} (${d.condition})` : d.productName,
        brand: d.brand,
        price: d.price,
        image_uri: d.imageUri,
        created_at: nowIso,
      }
      const k = keyOf(offer)
      if (seen.has(k)) continue
      seen.add(k)
      out.push(offer)
    }
    return out
  }

  function handleAddFlyerProductsToList(drafts: FlyerProductDraft[], storeName: string) {
    const nowIso = new Date().toISOString()
    let targetSessionId = currentSession?.id ?? null
    let createdSession: BackupSession | null = null
    if (!targetSessionId) {
      targetSessionId = snapshot.sessions.reduce((max, s) => Math.max(max, s.id), 0) + 1
      createdSession = {
        id: targetSessionId,
        list_name: 'Lista da Semana',
        store_name: 'Supermercado',
        status: 'active',
        is_active: 1,
        created_at: nowIso,
        completed_at: null,
        payments_json: '[]',
      }
    }
    const sessionId = targetSessionId
    const newItems: BackupItem[] = drafts.map((d) => ({
      uuid: generateUuid(),
      session_id: sessionId,
      product_name: d.productName,
      brand: d.brand,
      category: d.category,
      unit: 'un',
      notes: d.condition,
      checked: 0,
      price: d.price,
      quantity: d.quantity,
      image_uri: d.imageUri,
      created_at: nowIso,
    }))
    // Itens vindos de encarte/banner também ficam guardados em Ofertas
    setSnapshot((prev) => ({
      ...prev,
      sessions: createdSession ? [...prev.sessions, createdSession] : prev.sessions,
      items: [...newItems, ...prev.items],
      savedOffers: [...flyerDraftsToNewOffers(drafts, storeName, prev.savedOffers, nowIso), ...prev.savedOffers],
    }))
    if (createdSession) setSelectedSessionId(createdSession.id)
    setFlyerReview(null)
    setActiveTab('lists')
    showToast(`${newItems.length} produto(s) adicionado(s) à lista e guardado(s) em Ofertas!`)
  }

  function handleImportFromQr(plan: QrImportPlan) {
    const nowIso = new Date().toISOString()
    let sessionId = plan.targetSessionId
    let createdSession: BackupSession | null = null
    if (sessionId === null) {
      sessionId = snapshot.sessions.reduce((max, s) => Math.max(max, s.id), 0) + 1
      createdSession = {
        id: sessionId,
        list_name: plan.newListName,
        store_name: 'Supermercado',
        status: 'active',
        is_active: 1,
        created_at: nowIso,
        completed_at: null,
        payments_json: '[]',
      }
    }
    const sid = sessionId
    const preview = applyQrImport(snapshot.items, sid, plan, nowIso, generateUuid)
    setSnapshot((prev) => ({
      ...prev,
      sessions: createdSession ? [...prev.sessions, createdSession] : prev.sessions,
      items: applyQrImport(prev.items, sid, plan, nowIso, generateUuid).items,
    }))
    setSelectedSessionId(sid)
    setActiveTab('lists')
    setIsScanQrOpen(false)
    const parts = []
    if (preview.added) parts.push(`${preview.added} adicionado(s)`)
    if (preview.merged) parts.push(`${preview.merged} somado(s) a itens que já existiam`)
    showToast(`Lista recebida: ${parts.join(', ') || 'nada novo'}.`)
  }

  function handleSaveFlyerOffers(drafts: FlyerProductDraft[], storeName: string) {
    const nowIso = new Date().toISOString()
    const newOffers = flyerDraftsToNewOffers(drafts, storeName, snapshot.savedOffers, nowIso)
    setSnapshot((prev) => ({
      ...prev,
      savedOffers: [...flyerDraftsToNewOffers(drafts, storeName, prev.savedOffers, nowIso), ...prev.savedOffers],
    }))
    setFlyerReview(null)
    showToast(
      newOffers.length
        ? `${newOffers.length} oferta(s) salva(s) de ${storeName}!`
        : 'Essas ofertas já estavam salvas.',
    )
  }

  async function handleSaveProfile(fullName: string, nextAvatar: string) {
    if (!authSession) return
    const updatedProfile = await updateMyFullName(authSession, fullName)
    setAuthSession((prev) => (prev ? { ...prev, profile: updatedProfile } : null))
    setAvatarDataUrl(nextAvatar)
    showToast('Perfil atualizado!')
  }

  async function handleSignOut() {
    await signOutAccount()
    initialPullDoneRef.current = false
    setAuthSession(null)
    setIsMobileMenuOpen(false)
  }

  function handleCreateList(
    listName: string,
    storeName: string,
    environment: ShoppingEnvironment = 'supermercado',
  ) {
    const nextId = snapshot.sessions.reduce((max, s) => Math.max(max, s.id), 0) + 1
    const newSession: BackupSession = {
      id: nextId,
      list_name: listName,
      store_name: storeName,
      environment,
      status: 'active',
      is_active: 1,
      created_at: new Date().toISOString(),
      completed_at: null,
      payments_json: '[]',
    }
    setSnapshot((prev) => ({
      ...prev,
      sessions: [
        ...prev.sessions.map((s) => (s.status === 'active' ? { ...s, is_active: 0 } : s)),
        newSession,
      ],
    }))
    setSelectedSessionId(nextId)
    setActiveTab('lists')
    showToast(`Lista "${listName}" criada!`)
  }

  function handleEditList(
    sessionId: number,
    listName: string,
    storeName: string,
    environment: ShoppingEnvironment,
  ) {
    setSnapshot((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              list_name: listName,
              store_name: storeName,
              environment,
              updated_at: new Date().toISOString(),
            }
          : s,
      ),
    }))
    showToast(`Lista "${listName}" atualizada!`)
  }

  function handleSaveItem(
    data: {
      product_name: string
      brand: string
      category: string
      unit: string
      quantity: number
      price: number
      notes: string
      checked: number
      image_uri: string | null
    },
    editingUuid?: string | null,
  ) {
    let targetSessionId = currentSession?.id
    if (!targetSessionId) {
      const nextId = snapshot.sessions.reduce((max, s) => Math.max(max, s.id), 0) + 1
      targetSessionId = nextId
      const createdSession: BackupSession = {
        id: nextId,
        list_name: 'Lista da Semana',
        store_name: 'Supermercado',
        status: 'active',
        is_active: 1,
        created_at: new Date().toISOString(),
        completed_at: null,
        payments_json: '[]',
      }
      setSnapshot((prev) => ({
        ...prev,
        sessions: [...prev.sessions, createdSession],
        items: [
          ...prev.items,
          {
            uuid: generateUuid(),
            session_id: nextId,
            ...data,
            created_at: new Date().toISOString(),
          },
        ],
      }))
      setSelectedSessionId(nextId)
      showToast('Produto adicionado!')
      return
    }

    if (editingUuid) {
      setSnapshot((prev) => ({
        ...prev,
        items: prev.items.map((it) =>
          it.uuid === editingUuid ? { ...it, ...data, updated_at: new Date().toISOString() } : it,
        ),
      }))
      showToast('Produto atualizado.')
    } else {
      const newItem: BackupItem = {
        uuid: generateUuid(),
        session_id: targetSessionId,
        ...data,
        created_at: new Date().toISOString(),
      }
      setSnapshot((prev) => ({
        ...prev,
        items: [newItem, ...prev.items],
      }))
      showToast('Produto adicionado à lista!')
    }
    setEditingItem(null)
  }

  async function handleDeleteItem(item: BackupItem) {
    const ok = await confirm({
      title: 'Remover produto',
      message: `Remover "${item.product_name}" da lista?`,
      confirmLabel: 'Remover',
      tone: 'danger',
    })
    if (!ok) return
    setSnapshot((prev) => ({
      ...prev,
      items: prev.items.filter((it) => it !== item),
    }))
    showToast('Produto removido.')
  }

  function handleToggleChecked(item: BackupItem) {
    setSnapshot((prev) => ({
      ...prev,
      items: prev.items.map((it) =>
        it === item
          ? { ...it, checked: it.checked ? 0 : 1, updated_at: new Date().toISOString() }
          : it,
      ),
    }))
  }

  function setAllChecked(value: 0 | 1) {
    if (!currentSession) return
    const sessionId = currentSession.id
    setSnapshot((prev) => ({
      ...prev,
      items: prev.items.map((it) =>
        it.session_id === sessionId && it.checked !== value
          ? { ...it, checked: value, updated_at: new Date().toISOString() }
          : it,
      ),
    }))
    showToast(value ? 'Todos os itens marcados.' : 'Todos os itens desmarcados.')
  }

  function removeItemsWithUndo(toRemove: BackupItem[], label: string) {
    if (toRemove.length === 0) return
    const removeSet = new Set(toRemove)
    setSnapshot((prev) => ({ ...prev, items: prev.items.filter((it) => !removeSet.has(it)) }))
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current)
    setUndoState({ label, removed: toRemove })
    undoTimerRef.current = window.setTimeout(() => setUndoState(null), 8000)
  }

  function handleUndoRemove() {
    if (!undoState) return
    const restored = undoState.removed
    setSnapshot((prev) => {
      const present = new Set(prev.items)
      return { ...prev, items: [...restored.filter((it) => !present.has(it)), ...prev.items] }
    })
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current)
    setUndoState(null)
    showToast(`${restored.length} item(ns) restaurado(s).`)
  }

  async function handleRemoveCheckedItems() {
    const marked = currentSessionItems.filter((it) => it.checked)
    if (marked.length === 0) return
    const ok = await confirm({
      title: 'Apagar itens marcados',
      message: `Apagar ${marked.length} item(ns) marcado(s)?\n\nEles saem desta lista, da nuvem e do app no celular. Você ainda pode desfazer por 8 segundos.`,
      confirmLabel: `Apagar (${marked.length})`,
      tone: 'danger',
    })
    if (!ok) return
    removeItemsWithUndo(marked, `${marked.length} item(ns) apagado(s).`)
  }

  function handleDuplicateSessionToActive(sourceSession: BackupSession) {
    const nextId = snapshot.sessions.reduce((max, s) => Math.max(max, s.id), 0) + 1
    const sourceItems = snapshot.items.filter((it) => it.session_id === sourceSession.id)
    const nowIso = new Date().toISOString()

    const newSession: BackupSession = {
      id: nextId,
      list_name: `${sourceSession.list_name} (Cópia)`,
      store_name: sourceSession.store_name,
      status: 'active',
      is_active: 1,
      created_at: nowIso,
      completed_at: null,
      payments_json: '[]',
    }

    const clonedItems: BackupItem[] = sourceItems.map((it) => ({
      ...it,
      uuid: generateUuid(),
      session_id: nextId,
      checked: 0,
      created_at: nowIso,
    }))

    setSnapshot((prev) => ({
      ...prev,
      sessions: [...prev.sessions, newSession],
      items: [...clonedItems, ...prev.items],
    }))
    setSelectedSessionId(nextId)
    setActiveTab('lists')
    showToast(`Lista duplicada com ${clonedItems.length} itens!`)
  }

  function handleQuickAddToCurrentList(
    productName: string,
    brand: string,
    category: string,
    price: number,
    imageUri: string | null = null,
  ) {
    handleSaveItem({
      product_name: productName,
      brand,
      category: category || inferCategoryFromName(productName),
      unit: 'un',
      quantity: 1,
      price,
      notes: '',
      checked: 0,
      image_uri: imageUri,
    })
  }

  function handleDeleteOffer(offer: BackupOffer) {
    setSnapshot((prev) => ({
      ...prev,
      savedOffers: prev.savedOffers.filter((o) => o !== offer),
    }))
    showToast('Oferta removida.')
  }

  async function handleClearAllOffers(): Promise<boolean> {
    const total = snapshot.savedOffers.length
    if (total === 0) return false
    const ok = await confirm({
      title: 'Limpar ofertas salvas',
      message: `Remover todas as ${total} ofertas salvas? Essa ação não pode ser desfeita.`,
      confirmLabel: 'Limpar tudo',
      tone: 'danger',
    })
    if (!ok) return false
    setSnapshot((prev) => ({
      ...prev,
      savedOffers: [],
    }))
    showToast(`${total} oferta${total === 1 ? '' : 's'} removida${total === 1 ? '' : 's'}.`)
    return true
  }

  if (authChecking) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-night text-slate-300">
        <div className="flex flex-col items-center gap-3">
          <SwrComprasLogo />
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin text-brand-400" />
            Carregando suas listas...
          </div>
        </div>
      </div>
    )
  }

  if (!isAuthorized) {
    return (
      <>
        <AuthGateScreen
        session={authSession}
        onAuthenticated={(newSession) => {
          initialPullDoneRef.current = false
          setAuthSession(newSession)
        }}
        onSignedOut={() => {
          initialPullDoneRef.current = false
          setAuthSession(null)
        }}
        />
        <InstallHint appName="SWR Compras" url={WEB_APP_URL} accent={PWA_ACCENT} storageKey="swr_compras_install_hint_v1" />
        <PwaStatusBanners accent={PWA_ACCENT} />
      </>
    )
  }

  const rawName = authSession?.profile?.fullName?.trim()
  const emailPrefix = authSession?.email?.split('@')[0] ?? 'Usuário'
  const firstName = rawName
    ? rawName.split(/\s+/)[0]
    : emailPrefix.charAt(0).toUpperCase() + emailPrefix.slice(1)
  const userInitial = firstName.charAt(0).toUpperCase()

  const navItems: { id: ActiveTab; label: string; icon: typeof ListChecks; badge?: number }[] = [
    { id: 'lists', label: 'Minhas Listas', icon: ListChecks, badge: activeSessions.length },
    { id: 'markets', label: 'Mercados & Ofertas', icon: MapPin, badge: snapshot.savedOffers.length },
    { id: 'history', label: 'Histórico', icon: History, badge: completedSessions.length },
    { id: 'prices', label: 'Preços & Frequentes', icon: TrendingDown },
    { id: 'charts', label: 'Gráficos', icon: BarChart3 },
  ]
  const shortNavLabel: Record<ActiveTab, string> = {
    lists: 'Listas',
    markets: 'Ofertas',
    history: 'Histórico',
    prices: 'Preços',
    charts: 'Gráficos',
    apps: 'Apps',
    settings: 'Config.',
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-3">
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex items-center justify-between px-1">
          <SwrComprasLogo />
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div>
          <p className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400">
            Navegação
          </p>
          <nav className="space-y-0.5">
            {navItems.map((item) => {
              const Icon = item.icon
              const isActive = activeTab === item.id
              const itemTheme = VIEW_THEMES[item.id]
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id)
                    setSelectedCategory(null)
                    setIsMobileMenuOpen(false)
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-[13px] transition ${
                    isActive
                      ? itemTheme.navActiveClass
                      : 'font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition ${
                        isActive ? itemTheme.navIconActiveClass : itemTheme.navIconIdleClass
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    {item.label}
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="rounded-full bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-white/10 dark:text-slate-200">
                      {item.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>
        </div>

        {/* Páginas utilitárias dedicadas (sem popup, com paleta gradiente própria) */}
        <div className="space-y-1 border-t border-slate-200/70 pt-2.5 dark:border-slate-800/70">
          <button
            type="button"
            onClick={() => {
              setActiveTab('apps')
              setIsMobileMenuOpen(false)
            }}
            className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-[13px] transition ${
              activeTab === 'apps'
                ? VIEW_THEMES.apps.navActiveClass
                : 'font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition ${
                  activeTab === 'apps'
                    ? VIEW_THEMES.apps.navIconActiveClass
                    : VIEW_THEMES.apps.navIconIdleClass
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
              </span>
              Apps & Atualização
            </span>
            {pwaUpdate.available && (
              <span className="rounded-full bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                Nova
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('settings')
              setIsMobileMenuOpen(false)
            }}
            className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-[13px] transition ${
              activeTab === 'settings'
                ? VIEW_THEMES.settings.navActiveClass
                : 'font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition ${
                  activeTab === 'settings'
                    ? VIEW_THEMES.settings.navIconActiveClass
                    : VIEW_THEMES.settings.navIconIdleClass
                }`}
              >
                <Settings className="h-3.5 w-3.5" />
              </span>
              Configurações & Dados
            </span>
            {pendingCount > 0 && (
              <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-amber-950">
                {pendingCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Rodapé da sidebar compacto */}
      <div className="space-y-2 pt-2.5">
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800/80 dark:bg-card">
          <div className="space-y-1 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Listas abertas</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {activeSessions.length}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Total histórico</span>
              <span className="font-bold text-brand-700 dark:text-brand-400">
                {formatCurrency(historySummary.totalSpent)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 dark:border-slate-800/80 dark:bg-card">
          <button
            type="button"
            onClick={() => {
              setIsProfileModalOpen(true)
              setIsMobileMenuOpen(false)
            }}
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-1 text-left transition hover:bg-slate-100 dark:hover:bg-slate-800/60"
          >
            {avatarDataUrl ? (
              <img
                src={avatarDataUrl}
                alt={firstName}
                className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-brand-500/40"
              />
            ) : (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-700 to-brand-800 text-xs font-bold text-white">
                {userInitial}
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                {firstName}
              </p>
              <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                {authSession?.profile?.role === 'admin' ? 'Administrador' : 'Membro'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            title="Sair"
            className="rounded-lg p-2 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )

  const activeTheme = VIEW_THEMES[activeTab]

  return (
    <div
      className="flex min-h-dvh bg-paper text-slate-900 transition-colors dark:bg-night dark:text-slate-100"
      style={
        {
          '--view-glass-bg': activeTheme.glassBgDark,
          '--view-tile-bg': activeTheme.tileBgDark,
          '--view-well-bg': activeTheme.wellBgDark,
          '--view-glass-border': activeTheme.glassBorderDark,
        } as React.CSSProperties
      }
    >
      {/* Sidebar Desktop com leve matiz da seção ativa */}
      <aside
        className="view-themed-sidebar sticky top-0 hidden h-dvh w-64 shrink-0 border-r border-slate-200 bg-white transition-colors duration-500 dark:border-white/10 lg:block"
        style={theme === 'dark' ? { backgroundColor: activeTheme.sidebarBgDark } : undefined}
      >
        {sidebarContent}
      </aside>

      {/* Drawer Mobile */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-slate-950/70 backdrop-blur-xs lg:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        >
          <aside
            className="view-themed-sidebar h-full w-72 max-w-[85vw] overflow-y-auto border-r border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] dark:border-white/10"
            style={theme === 'dark' ? { backgroundColor: activeTheme.sidebarBgDark } : undefined}
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Área Principal com gradiente luminoso de página inteira na cor do menu ativo */}
      <div
        className="relative flex min-w-0 flex-1 flex-col transition-all duration-500"
        style={{
          background: theme === 'dark' ? activeTheme.pageBgDark : activeTheme.pageBgLight,
        }}
      >
        {/* Header Mobile */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-brand-900 bg-brand-800 px-4 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] backdrop-blur-md dark:border-slate-800/80 dark:bg-panel/95 lg:hidden">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              className="relative hidden rounded-xl border border-slate-200 p-2 text-slate-600 dark:border-slate-800 dark:text-slate-300"
            >
              <Menu className="h-5 w-5" />
              {pendingCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-amber-950">
                  {pendingCount}
                </span>
              )}
            </button>
            <SwrComprasLogo onDark />
          </div>
          <button
            type="button"
            onClick={() => setIsProfileModalOpen(true)}
            className="flex items-center gap-2 rounded-full border border-white/20 bg-white/10 py-1 pl-1 pr-2.5 dark:border-slate-800 dark:bg-slate-900"
          >
            {avatarDataUrl ? (
              <img src={avatarDataUrl} alt={firstName} className="h-6 w-6 rounded-full object-cover" />
            ) : (
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-700 text-[10px] font-bold text-white">
                {userInitial}
              </span>
            )}
            <span className="text-xs font-semibold text-white">{firstName}</span>
          </button>
        </header>

        <main className="view-themed-main w-full flex-1 space-y-4 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-4 sm:space-y-5 sm:px-6 sm:pt-5 lg:px-8 lg:pb-5 2xl:px-10">
          {/* Cabeçalho compacto (celular) */}
          <div className="flex items-center justify-between gap-2 md:hidden">
            <h1 className="truncate text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
              {activeTab === 'lists' && 'Minhas listas'}
              {activeTab === 'markets' && 'Mercados & ofertas'}
              {activeTab === 'history' && 'Histórico'}
              {activeTab === 'prices' && 'Preços & frequentes'}
              {activeTab === 'charts' && 'Gráficos'}
              {activeTab === 'apps' && 'Apps & Atualização'}
              {activeTab === 'settings' && 'Configurações & Dados'}
            </h1>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-card dark:text-slate-300"
                aria-label="Alternar tema"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => setIsNewListOpen(true)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:bg-card dark:text-slate-200"
              >
                <Plus className="h-4 w-4" />
                Nova lista
              </button>
            </div>
          </div>
          {/* Hero Header Card moderno (com paleta gradiente dinâmica por menu) */}
          <section
            className={`hidden rounded-2xl border p-5 shadow-xs backdrop-blur-xs transition-colors duration-300 md:block sm:p-6 ${activeTheme.heroCardClass}`}
          >
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex items-center gap-3.5">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition-all duration-300 ${activeTheme.heroIconClass}`}
                >
                  {activeTab === 'lists' ? (
                    <ListChecks className="h-6 w-6" />
                  ) : activeTab === 'markets' ? (
                    <MapPin className="h-6 w-6" />
                  ) : activeTab === 'history' ? (
                    <History className="h-6 w-6" />
                  ) : activeTab === 'prices' ? (
                    <TrendingDown className="h-6 w-6" />
                  ) : activeTab === 'apps' ? (
                    <Smartphone className="h-6 w-6" />
                  ) : activeTab === 'settings' ? (
                    <Settings className="h-6 w-6" />
                  ) : (
                    <BarChart3 className="h-6 w-6" />
                  )}
                </div>
                <div>
                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                    {activeTheme.title}
                  </h1>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
                    Olá, <strong className="text-slate-700 dark:text-slate-200">{firstName}</strong> ·{' '}
                    {activeTheme.subtitle}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                  className="rounded-xl border border-slate-200 bg-white/90 p-2.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700/80 dark:bg-well dark:text-slate-300 dark:hover:bg-slate-800"
                  title="Alternar tema"
                >
                  {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => setIsNewListOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-well dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Plus className="h-4 w-4" />
                  Nova lista
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEditingItem(null)
                    setIsItemModalOpen(true)
                  }}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-md transition ${activeTheme.ctaClass}`}
                >
                  <Sparkles className="h-4 w-4" />
                  Adicionar produto
                </button>
              </div>
            </div>
          </section>

          {/* 4 KPI Cards com paleta moderna */}
          <section className={`kpi-strip ${activeTab === 'charts' || activeTab === 'apps' || activeTab === 'settings' ? 'hidden' : 'grid'} grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4`}>
            <div className="view-glass-tile rounded-2xl border border-slate-200/90 bg-gradient-to-br from-white to-brand-50/40 p-5 dark:border-brand-500/15 dark:from-card dark:to-[#0c1d22]">
              <div className="flex items-start justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Estimativa da lista
                </span>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-700 to-brand-800 text-white shadow-sm shadow-brand-500/25">
                  <ShoppingBag className="h-4.5 w-4.5" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
                {formatCurrency(activeListStats.total)}
              </p>
              <p className="mt-1.5 text-xs font-medium text-brand-700 dark:text-brand-400">
                {currentSession ? currentSession.list_name : 'Nenhuma lista ativa'}
              </p>
            </div>

            <div className="view-glass-tile rounded-2xl border border-slate-200/90 bg-gradient-to-br from-white to-sky-50/40 p-5 dark:border-sky-500/15 dark:from-card dark:to-[#0c1829]">
              <div className="flex items-start justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Produtos planejados
                </span>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-sm shadow-sky-500/25">
                  <ListChecks className="h-4.5 w-4.5" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
                {activeListStats.totalItems} {activeListStats.totalItems === 1 ? 'item' : 'itens'}
              </p>
              <p className="mt-1.5 text-xs font-medium text-sky-600 dark:text-sky-400">
                Em {activeListStats.categoriesCount}{' '}
                {activeListStats.categoriesCount === 1 ? 'categoria' : 'categorias'}
              </p>
            </div>

            <div className="view-glass-tile rounded-2xl border border-slate-200/90 bg-gradient-to-br from-white to-indigo-50/40 p-5 dark:border-indigo-500/15 dark:from-card dark:to-[#13142b]">
              <div className="flex items-start justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Histórico de compras
                </span>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm shadow-indigo-500/25">
                  <History className="h-4.5 w-4.5" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
                {formatCurrency(historySummary.totalSpent)}
              </p>
              <p className="mt-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400">
                {completedSessions.length}{' '}
                {completedSessions.length === 1 ? 'compra finalizada' : 'compras finalizadas'}
              </p>
            </div>

            <div className="view-glass-tile rounded-2xl border border-slate-200/90 bg-gradient-to-br from-white to-amber-50/40 p-5 dark:border-amber-500/15 dark:from-card dark:to-[#1e1812]">
              <div className="flex items-start justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Ofertas & Preços
                </span>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-sm shadow-amber-500/25">
                  <Tag className="h-4.5 w-4.5" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
                {snapshot.savedOffers.length} ofertas
              </p>
              <p className="mt-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                {monitoredPrices.length} produtos monitorados
              </p>
            </div>
          </section>

          {/* ABA 1: MINHAS LISTAS (Grid moderno de cards agrupados por categoria) */}
          {activeTab === 'lists' && (
            <div className="grid grid-cols-1 items-start gap-5">
              <div className="space-y-4">
                {/* Barra de seleção de lista + busca */}
                <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800/80 dark:bg-card sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    {activeSessions.length === 0 ? (
                      <span className="text-xs text-slate-400">
                        Nenhuma lista ativa. Crie uma nova lista para começar.
                      </span>
                    ) : (
                      activeSessions.map((s) => {
                        const env = normalizeEnvironment(s.environment)
                        const envMeta = getEnvironmentMeta(env)
                        const isSelected = currentSession?.id === s.id
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              setSelectedSessionId(s.id)
                              setSelectedCategory(null)
                            }}
                            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                              isSelected
                                ? 'bg-gradient-to-r from-brand-700 to-brand-800 text-white shadow-xs'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800/90 dark:text-slate-300 dark:hover:bg-slate-700'
                            }`}
                          >
                            <Store className="h-3.5 w-3.5" />
                            <span>{s.list_name}</span>
                            <span
                              className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                                isSelected
                                  ? 'bg-white/20 text-white'
                                  : `${envMeta.bgClass} ${envMeta.textClass}`
                              }`}
                            >
                              {envMeta.shortLabel}
                            </span>
                          </button>
                        )
                      })
                    )}
                    {currentSession && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingListSession(currentSession)
                          setIsNewListOpen(true)
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-night dark:text-slate-300 dark:hover:bg-slate-800"
                        title="Editar nome, loja ou ambiente da lista"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Editar
                      </button>
                    )}
                  </div>

                  <div className="relative w-full sm:w-60">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Buscar na lista..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs text-slate-900 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-night dark:text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setIsScanQrOpen(true)}
                    className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:border-brand-500/50 hover:bg-brand-50/50 dark:border-slate-800 dark:bg-card dark:hover:border-brand-500/40 dark:hover:bg-brand-500/5 sm:p-5"
                  >
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-500/15 text-brand-700 dark:text-brand-400">
                      <ScanLine className="h-7 w-7" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-base font-bold text-slate-900 dark:text-white">Ler QR de outra lista</span>
                      <span className="block text-xs text-slate-500 dark:text-slate-400">
                        Junte a lista de outra pessoa com a sua, somando as quantidades
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={!currentSession || currentSessionItems.length === 0}
                    onClick={() => setIsShareQrOpen(true)}
                    className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:border-brand-500/50 hover:bg-brand-50/50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-800 dark:bg-card dark:hover:border-brand-500/40 dark:hover:bg-brand-500/5 sm:p-5"
                  >
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-700 dark:text-sky-400">
                      <QrCode className="h-7 w-7" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-base font-bold text-slate-900 dark:text-white">Compartilhar por QR</span>
                      <span className="block text-xs text-slate-500 dark:text-slate-400">
                        Mostre sua lista para outra pessoa ler com o celular
                      </span>
                    </span>
                  </button>
                </div>

                {currentSession && currentSessionItems.length > 0 && (
                  <ListToolbar
                    status={statusFilter}
                    onStatus={setStatusFilter}
                    category={selectedCategory}
                    onCategory={setSelectedCategory}
                    categoryOptions={currentListCategoryEntries}
                    brand={brandFilter}
                    onBrand={setBrandFilter}
                    brandOptions={brandOptions}
                    onlyDeals={onlyDeals}
                    onOnlyDeals={setOnlyDeals}
                    sort={itemSort}
                    onSort={setItemSort}
                    shownCount={filteredCurrentItems.length}
                    totalCount={currentSessionItems.length}
                    shownTotal={filteredTotal}
                    pendingCount={currentSessionItems.length - checkedCount}
                    checkedCount={checkedCount}
                    hasActiveFilters={hasActiveFilters}
                    onClearFilters={clearItemFilters}
                    onCheckAll={() => setAllChecked(1)}
                    onUncheckAll={() => setAllChecked(0)}
                    onRemoveChecked={handleRemoveCheckedItems}
                  />
                )}

                {/* Grid agrupado por categoria (sem listão interminável) */}
                {groupedItemsByCategory.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center dark:border-slate-800 dark:bg-card">
                    <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                      {currentSessionItems.length > 0
                        ? 'Nenhum item corresponde aos filtros'
                        : 'Nenhum produto nesta lista ainda'}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Clique em &ldquo;Adicionar produto&rdquo; ou escolha itens nas abas de Ofertas e Preços.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-5">
                    {groupedItemsByCategory.map(([catName, catItems]) => {
                      const color = itemSort === 'category' ? getCategoryColor(catName) : '#16a34a'
                      const catTotal = catItems.reduce(
                        (s, it) => s + (Number(it.price) || 0) * (Number(it.quantity) || 1),
                        0,
                      )

                      return (
                        <div
                          key={catName}
                          className="cat-group rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800/80 dark:bg-card"
                        >
                          <div className="mb-3.5 flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800/80">
                            <div className="flex items-center gap-2">
                              <span
                                className="h-3 w-3 rounded-full"
                                style={{ backgroundColor: color }}
                              />
                              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                                {catName}
                              </h3>
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                                {catItems.length}
                              </span>
                            </div>
                            {catTotal > 0 && (
                              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                                {formatCurrency(catTotal)}
                              </span>
                            )}
                          </div>

                          <div className="item-grid grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
                            {catItems.map((item, idx) => {
                              const subtotal =
                                (Number(item.price) || 0) * (Number(item.quantity) || 1)
                              return (
                                <div
                                  key={item.uuid || `${item.product_name}-${idx}`}
                                  className={`item-row group flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 transition hover:border-brand-400/50 hover:bg-white dark:border-slate-800/80 dark:bg-well dark:hover:border-brand-500/35 dark:hover:bg-[#0f172a] ${
                                    item.checked ? 'opacity-60' : ''
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => handleToggleChecked(item)}
                                    title={item.checked ? 'Tirar do carrinho' : 'Marcar como no carrinho'}
                                    className="tap-target shrink-0 text-slate-300 hover:text-brand-600 dark:text-slate-600"
                                  >
                                    {item.checked ? (
                                      <CheckCircle2 className="h-5 w-5 text-brand-600" />
                                    ) : (
                                      <Circle className="h-5 w-5" />
                                    )}
                                  </button>
                                  <ProductAvatar
                                    productName={item.product_name}
                                    brand={item.brand}
                                    category={item.category}
                                    imageUri={item.image_uri}
                                    size="md"
                                  />

                                  <div className="min-w-0 flex-1">
                                    <p
                                      className={`truncate text-sm font-bold text-slate-900 dark:text-white ${
                                        item.checked ? 'line-through' : ''
                                      }`}
                                    >
                                      {item.product_name}
                                    </p>
                                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                                      {item.brand ? `${item.brand} · ` : ''}
                                      {item.quantity} {item.unit || 'un'}
                                      {item.price > 0 ? ` × ${formatCurrency(item.price)}` : ''}
                                    </p>
                                    {item.notes && (
                                      <p className="mt-0.5 truncate text-[10px] text-slate-500 dark:text-slate-400">
                                        {item.notes}
                                      </p>
                                    )}
                                    <div className="mt-1.5 flex items-center justify-between gap-2">
                                      <span className="text-xs font-extrabold text-brand-700 dark:text-brand-400">
                                        {subtotal > 0 ? formatCurrency(subtotal) : 'Sem preço'}
                                      </span>
                                      <div className="flex items-center gap-0.5 opacity-80 transition group-hover:opacity-100">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingItem(item)
                                            setIsItemModalOpen(true)
                                          }}
                                          className="tap-target rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-white"
                                          title="Editar"
                                        >
                                          <Pencil className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteItem(item)}
                                          className="tap-target rounded-lg p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-500"
                                          title="Remover"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

            </div>
          )}

          {/* ABA: GRÁFICOS */}
          {activeTab === 'charts' && (
            <ChartsPage
              sessions={snapshot.sessions}
              items={snapshot.items}
              currentListName={currentSession?.list_name ?? null}
              currentListTotal={activeListStats.total}
            />
          )}

          {/* ABA 2: MERCADOS & OFERTAS (GPS + Portais Oficiais + Leitor de Encarte IA + Ofertas Salvas) */}
          {activeTab === 'markets' && (
            <div className="space-y-6">
              {/* Bloco 1: Localizar mercados próximos + Extrair Encarte IA */}
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <div className="view-glass-tile rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-sky-50/60 p-5 dark:border-sky-500/20 dark:from-card dark:to-[#0c1a2e]">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-500 text-white shadow-sm shadow-sky-500/30">
                        <MapPin className="h-5 w-5" />
                      </span>
                      <div>
                        <h2 className="text-base font-bold text-slate-900 dark:text-white">
                          Localizar mercados próximos
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Usa sua localização para encontrar supermercados e atacarejos por perto
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={loadingMarkets}
                      onClick={handleLocateMarkets}
                      className="inline-flex items-center gap-2 rounded-xl bg-sky-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-sky-600 disabled:opacity-60"
                    >
                      {loadingMarkets ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Navigation className="h-4 w-4" />
                      )}
                      Localizar agora
                    </button>
                  </div>

                  {marketsError && (
                    <p className="mt-3 text-xs font-medium text-rose-500">{marketsError}</p>
                  )}

                  {nearbyMarkets.length > 0 && (
                    <div className="mt-4 grid max-h-72 grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
                      {nearbyMarkets.map((m) => (
                        <div
                          key={m.id}
                          className="rounded-xl border border-slate-200/80 bg-white/90 p-3 dark:border-slate-800 dark:bg-night"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                              {m.name}
                            </p>
                            <span className="shrink-0 rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-600 dark:text-sky-400">
                              {m.distanceKm.toFixed(1).replace('.', ',')} km
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-slate-500">
                            {m.category} · {m.address}
                          </p>
                          <div className="mt-2.5 flex items-center gap-2">
                            <a
                              href={m.mapsUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg bg-sky-600/15 px-2.5 py-1 text-[11px] font-semibold text-sky-600 hover:bg-sky-600/25 dark:text-sky-400"
                            >
                              Rota Maps
                              <ExternalLink className="h-3 w-3" />
                            </a>
                            <a
                              href={m.offersSearchUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg bg-brand-600/15 px-2.5 py-1 text-[11px] font-semibold text-brand-700 hover:bg-brand-600/25 dark:text-brand-400"
                            >
                              Ver ofertas
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Leitor de encarte com Gemini IA */}
                <div className="view-glass-tile rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-indigo-50/60 p-5 dark:border-indigo-500/20 dark:from-card dark:to-[#141430]">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm shadow-indigo-500/30">
                        <Camera className="h-5 w-5" />
                      </span>
                      <div>
                        <h2 className="text-base font-bold text-slate-900 dark:text-white">
                          Capturar ofertas de encarte (IA)
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Envie uma foto ou print de folheto para extrair os preços automaticamente
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={analyzingFlyer}
                      onClick={() => {
                        if (!hasGeminiKey) {
                          setIsSettingsOpen(true)
                          return
                        }
                        flyerInputRef.current?.click()
                      }}
                      className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
                    >
                      {analyzingFlyer ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Sparkles className="h-4 w-4" />
                      )}
                      {analyzingFlyer
                        ? 'Lendo encarte...'
                        : hasGeminiKey
                          ? 'Enviar encarte'
                          : 'Entre para usar a IA'}
                    </button>
                    <input
                      ref={flyerInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleFlyerUpload}
                      className="hidden"
                    />
                  </div>
                </div>
              </div>

              {/* Portais Oficiais de Ofertas */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800/80 dark:bg-card">
                <h2 className="mb-3.5 text-base font-bold text-slate-900 dark:text-white">
                  Portais oficiais de ofertas e tabloides
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                  {getOfferPortalsForEnvironment(currentSession?.environment).map((portal) => (
                    <a
                      key={portal.id}
                      href={portal.url}
                      target="_blank"
                      rel="noreferrer"
                      className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 outline-none transition hover:-translate-y-0.5 hover:border-brand-500/50 hover:bg-white hover:shadow-md hover:shadow-slate-900/5 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-slate-800 dark:bg-well dark:hover:border-brand-500/40 dark:hover:bg-card dark:hover:shadow-black/30"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white"
                            style={{ backgroundColor: portal.accentColor }}
                          >
                            {portal.badgeText}
                          </span>
                          <ExternalLink className="h-3.5 w-3.5 text-slate-400 transition group-hover:text-brand-600" />
                        </div>
                        <p className="mt-2.5 text-sm font-bold text-slate-900 dark:text-white">
                          {portal.shortName}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {portal.subtitle}
                        </p>
                      </div>
                      <span className="mt-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        {portal.regionTag}
                      </span>
                    </a>
                  ))}
                </div>
              </div>

              {/* Ofertas Salvas com filtros */}
              <SavedOffersPanel
                offers={snapshot.savedOffers}
                lists={activeSessions}
                currentListId={currentSession?.id ?? null}
                onChangeList={setSelectedSessionId}
                onAdd={(offer) =>
                  handleSaveItem({
                    product_name: offer.product_name,
                    brand: offer.brand,
                    category: inferCategoryFromName(offer.product_name),
                    unit: 'un',
                    quantity: 1,
                    price: offer.price,
                    notes: offer.store_name ? `Oferta ${offer.store_name}` : '',
                    checked: 0,
                    image_uri: offer.image_uri,
                  })
                }
                onDelete={handleDeleteOffer}
                onClearAll={handleClearAllOffers}
              />
            </div>
          )}

          {/* ABA 3: HISTÓRICO */}
          {activeTab === 'history' && (
            <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-7 xl:col-span-8">
                {completedSessions.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white py-14 text-center dark:border-slate-800/80 dark:bg-card">
                    <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                      Nenhuma compra concluída no histórico ainda.
                    </p>
                  </div>
                ) : (
                  completedSessions.map((session) => {
                    const stats = historySummary.bySession.get(session.id) ?? {
                      total: 0,
                      count: 0,
                    }
                    const isExpanded = selectedHistoryId === session.id
                    const sessionItems = snapshot.items.filter((i) => i.session_id === session.id)

                    return (
                      <div
                        key={session.id}
                        className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800/80 dark:bg-card"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <h3 className="text-base font-bold text-slate-900 dark:text-white">
                              {session.store_name || session.list_name}
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {session.list_name} ·{' '}
                              {formatShortDate(session.completed_at || session.created_at)} ·{' '}
                              {stats.count} itens
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-lg font-extrabold text-brand-700 dark:text-brand-400">
                              {formatCurrency(stats.total)}
                            </span>
                            {session.receipt_image_uri && (
                              <button
                                type="button"
                                onClick={() => {
                                  setReceiptZoom(1)
                                  setViewingReceipt({
                                    uri: session.receipt_image_uri!,
                                    title: session.store_name || session.list_name,
                                  })
                                }}
                                title="Ver foto do comprovante"
                                className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                              >
                                <Camera className="h-3.5 w-3.5" />
                                Comprovante
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setEditingListSession(session)
                                setIsNewListOpen(true)
                              }}
                              title="Editar nome do mercado ou lista"
                              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicateSessionToActive(session)}
                              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                              <Copy className="h-3.5 w-3.5" />
                              Repetir lista
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedHistoryId(isExpanded ? null : session.id)
                              }
                              className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                            >
                              {isExpanded ? 'Ocultar' : 'Ver itens'}
                            </button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="mt-4 grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800 sm:grid-cols-2">
                            {sessionItems.map((it, idx) => (
                              <div
                                key={it.uuid || idx}
                                className="flex items-center gap-2.5 rounded-xl bg-slate-50 p-2.5 dark:bg-well"
                              >
                                <ProductAvatar
                                  productName={it.product_name}
                                  brand={it.brand}
                                  category={it.category}
                                  imageUri={it.image_uri}
                                  size="sm"
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                                    {it.product_name}
                                  </p>
                                  <p className="text-[11px] text-slate-400">
                                    {it.quantity} {it.unit}
                                  </p>
                                </div>
                                <span className="text-xs font-bold text-slate-900 dark:text-white">
                                  {formatCurrency((it.price || 0) * (it.quantity || 1))}
                                </span>
                                <div className="flex shrink-0 items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingItem(it)
                                      setIsItemModalOpen(true)
                                    }}
                                    title="Editar item"
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteItem(it)}
                                    title="Excluir item"
                                    className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/15 hover:text-rose-500"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })
                )}
              </div>

              <div className="lg:sticky lg:top-6 lg:col-span-5 xl:col-span-4">
                <CategoryDonutChart
                  title="Histórico por categoria"
                  subtitle="Distribuição de gastos nas compras finalizadas"
                  entries={historySummary.categoryEntries}
                  selectedCategory={selectedCategory}
                  onSelectCategory={setSelectedCategory}
                />
              </div>
            </div>
          )}

          {/* ABA 4: PREÇOS & FREQUENTES com fotos reais */}
          {activeTab === 'prices' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800/80 dark:bg-card">
              <h2 className="mb-4 text-base font-bold text-slate-900 dark:text-white">
                Produtos frequentes e histórico de preços
              </h2>
              {monitoredPrices.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  Adicione preços aos produtos para acompanhar o menor e o preço médio.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                  {monitoredPrices.map((p) => (
                    <div
                      key={`${p.productName}-${p.brand}`}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-well"
                    >
                      <div>
                        <div className="flex items-start gap-3">
                          <ProductAvatar
                            productName={p.productName}
                            brand={p.brand}
                            category={p.category}
                            imageUri={p.imageUri}
                            size="md"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <p className="line-clamp-2 text-sm font-bold text-slate-900 dark:text-white">
                                {p.productName}
                              </p>
                              <span className="shrink-0 rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                {p.count}x
                              </span>
                            </div>
                            {p.brand && <p className="text-xs text-slate-400">{p.brand}</p>}
                          </div>
                        </div>

                        <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-white p-2.5 text-center dark:bg-card">
                          <div>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400">Último</p>
                            <p className="text-xs font-bold text-slate-900 dark:text-white">
                              {formatCurrency(p.latestPrice)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400">Menor</p>
                            <p className="text-xs font-bold text-brand-700 dark:text-brand-400">
                              {formatCurrency(p.minPrice)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400">Médio</p>
                            <p className="text-xs font-bold text-sky-700 dark:text-sky-400">
                              {formatCurrency(p.avgPrice)}
                            </p>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          handleQuickAddToCurrentList(
                            p.productName,
                            p.brand,
                            p.category,
                            p.latestPrice,
                            p.imageUri,
                          )
                        }
                        className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-brand-600/15 py-2 text-xs font-semibold text-brand-700 hover:bg-brand-600/25 dark:text-brand-400"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Adicionar à lista
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'apps' && (
            <AppsAndUpdatesView onOpenInstallPwa={() => setIsInstallOpen(true)} />
          )}

          {activeTab === 'settings' && (
            <SystemHubView
              isAdmin={authSession?.profile?.role === 'admin'}
              pendingUsersCount={pendingCount}
              hasGeminiKey={hasGeminiKey}
              onOpenAiSettings={() => setIsSettingsOpen(true)}
              onOpenAdminUsers={() => setIsAdminModalOpen(true)}
              onOpenInvite={() => setIsInviteOpen(true)}
              onOpenProfile={() => setIsProfileModalOpen(true)}
            />
          )}
        </main>

        {/* Barra inferior (celular e tablet) */}
        <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md dark:border-slate-800 dark:bg-panel/95 lg:hidden">
          <div className="mx-auto grid max-w-xl grid-cols-6">
            {navItems.map((item) => {
              const Icon = item.icon
              const active = activeTab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id)
                    window.scrollTo({ top: 0 })
                  }}
                  className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold min-[400px]:text-[11px] ${
                    active ? 'text-brand-700 dark:text-brand-400' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  {shortNavLabel[item.id]}
                </button>
              )
            })}
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              className="relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400 min-[400px]:text-[11px]"
            >
              <Menu className="h-5 w-5" />
              Mais
              {pendingCount > 0 && (
                <span className="absolute right-[22%] top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-amber-950">
                  {pendingCount}
                </span>
              )}
            </button>
          </div>
        </nav>

        {/* Barra de ação (celular): aparece quando há itens marcados */}
        {activeTab === 'lists' && checkedCount > 0 && (
          <div className="fixed inset-x-3 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-40 flex items-center gap-2 rounded-2xl border border-slate-200 bg-white/95 p-2 pl-4 shadow-xl backdrop-blur-md dark:border-slate-700 dark:bg-panel/95 md:hidden">
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
              {checkedCount} {checkedCount === 1 ? 'marcado' : 'marcados'}
            </span>
            <button
              type="button"
              onClick={() => setAllChecked(0)}
              className="rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Desmarcar
            </button>
            <button
              type="button"
              onClick={handleRemoveCheckedItems}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white"
            >
              <Trash2 className="h-4 w-4" />
              Apagar ({checkedCount})
            </button>
          </div>
        )}

        {/* Botão flutuante: adicionar produto (celular) */}
        {activeTab === 'lists' && (
          <button
            type="button"
            onClick={() => {
              setEditingItem(null)
              setIsItemModalOpen(true)
            }}
            aria-label="Adicionar produto"
            className={`fixed ${checkedCount > 0 ? 'bottom-[calc(8.5rem+env(safe-area-inset-bottom))]' : 'bottom-[calc(4.75rem+env(safe-area-inset-bottom))]'} right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-brand-700 to-brand-800 text-white shadow-lg shadow-brand-600/40 md:hidden`}
          >
            <Plus className="h-7 w-7" />
          </button>
        )}
      </div>

      {/* Modais */}
      <ItemModal
        isOpen={isItemModalOpen}
        editingItem={editingItem}
        environment={currentSession?.environment}
        onClose={() => {
          setIsItemModalOpen(false)
          setEditingItem(null)
        }}
        onSave={handleSaveItem}
        onOpenAsFlyer={(file) => {
          setIsItemModalOpen(false)
          setEditingItem(null)
          void processFlyerFile(file)
        }}
      />

      <FlyerProductsModal
        isOpen={flyerReview !== null}
        storeName={flyerReview?.storeName ?? ''}
        products={flyerReview?.products ?? []}
        targetListName={currentSession?.list_name ?? 'Lista da Semana'}
        onClose={() => setFlyerReview(null)}
        onAddToList={handleAddFlyerProductsToList}
        onSaveOffers={handleSaveFlyerOffers}
      />

      {analyzingFlyer && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs">
          <div className="flex items-center gap-3 rounded-2xl bg-white px-5 py-4 text-sm font-semibold text-slate-800 shadow-2xl dark:bg-card dark:text-white">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-500" />
            Lendo o encarte e recortando os produtos...
          </div>
        </div>
      )}

      <NewListModal
        isOpen={isNewListOpen}
        editingSession={editingListSession}
        onClose={() => {
          setIsNewListOpen(false)
          setEditingListSession(null)
        }}
        onCreate={handleCreateList}
        onEdit={handleEditList}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        session={authSession}
        onMessage={(message) => showToast(message)}
      />

      {authSession && (
        <>
          <AdminUsersModal
            isOpen={isAdminModalOpen}
            session={authSession}
            onClose={() => {
              setIsAdminModalOpen(false)
              void refreshPending()
            }}
            appName="SWR Compras"
            appUrl="https://compras.swrdev.com.br/"
            accent="emerald"
            subtitle="Compartilhado com o SWR Finanças e o app Android"
            accessExtraLine={`No Android, baixe o app: ${APP_PAGE_URL}`}
            onChanged={refreshPending}
          />
          <InviteAppModal isOpen={isInviteOpen} onClose={() => setIsInviteOpen(false)} />
          <InstallAppModal
            open={isInstallOpen}
            onClose={() => setIsInstallOpen(false)}
            appName="SWR Compras"
            url={WEB_APP_URL}
            accent={PWA_ACCENT}
          />
          <InstallHint appName="SWR Compras" url={WEB_APP_URL} accent={PWA_ACCENT} storageKey="swr_compras_install_hint_v1" />
          <PwaStatusBanners accent={PWA_ACCENT} />
          <ShareListQrModal
            isOpen={isShareQrOpen}
            listName={currentSession?.list_name ?? ''}
            items={currentSessionItems}
            onClose={() => setIsShareQrOpen(false)}
          />
          <ScanListQrModal
            isOpen={isScanQrOpen}
            sessions={activeSessions}
            defaultSessionId={currentSession?.id ?? null}
            items={snapshot.items}
            onClose={() => setIsScanQrOpen(false)}
            onConfirm={handleImportFromQr}
          />
          <ProfileModal
            isOpen={isProfileModalOpen}
            session={authSession}
            avatarDataUrl={avatarDataUrl}
            onClose={() => setIsProfileModalOpen(false)}
            onSaveProfile={handleSaveProfile}
          />
        </>
      )}

      {undoState && (
        <div className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-xl ring-1 ring-white/10">
          <span>{undoState.label}</span>
          <button
            type="button"
            onClick={handleUndoRemove}
            className="rounded-lg bg-brand-500 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-brand-400"
          >
            Desfazer
          </button>
        </div>
      )}

      {viewingReceipt && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-xs sm:p-4"
          onClick={() => setViewingReceipt(null)}
        >
          <div
            className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-4 py-3">
              <h3 className="truncate text-sm font-bold text-white">
                Comprovante · {viewingReceipt.title}
              </h3>
              <button
                type="button"
                onClick={() => setViewingReceipt(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-auto bg-slate-950 p-3 text-center">
              <img
                src={viewingReceipt.uri}
                alt="Comprovante fiscal"
                onDoubleClick={() => setReceiptZoom((z) => (z > 1 ? 1 : 2))}
                style={{ width: `${Math.round(receiptZoom * 100)}%`, maxWidth: receiptZoom === 1 ? '100%' : 'none' }}
                className="mx-auto cursor-zoom-in rounded-lg object-contain transition-[width] duration-150"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 px-4 py-3">
              <div className="inline-flex items-center gap-1 rounded-xl bg-slate-800 p-1">
                <button
                  type="button"
                  disabled={receiptZoom <= 1}
                  onClick={() => setReceiptZoom((z) => Math.max(1, Math.round((z - 0.5) * 10) / 10))}
                  className="rounded-lg px-2.5 py-1 text-sm font-bold text-white hover:bg-slate-700 disabled:opacity-40"
                >
                  −
                </button>
                <button
                  type="button"
                  onClick={() => setReceiptZoom(1)}
                  className="min-w-12 rounded-lg px-2 py-1 text-xs font-bold text-slate-200 hover:bg-slate-700"
                >
                  {Math.round(receiptZoom * 100)}%
                </button>
                <button
                  type="button"
                  disabled={receiptZoom >= 3.5}
                  onClick={() => setReceiptZoom((z) => Math.min(3.5, Math.round((z + 0.5) * 10) / 10))}
                  className="rounded-lg px-2.5 py-1 text-sm font-bold text-white hover:bg-slate-700 disabled:opacity-40"
                >
                  +
                </button>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={viewingReceipt.uri}
                  download={`comprovante-${viewingReceipt.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.jpg`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-700"
                >
                  Baixar foto
                </a>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await fetch(viewingReceipt.uri)
                      const blob = await res.blob()
                      const file = new File([blob], 'comprovante.jpg', { type: blob.type || 'image/jpeg' })
                      if (navigator.canShare && navigator.canShare({ files: [file] })) {
                        await navigator.share({
                          title: `Comprovante · ${viewingReceipt.title}`,
                          files: [file],
                        })
                        return
                      }
                    } catch {
                      // fallback abaixo
                    }
                    const msg = `Comprovante da compra em ${viewingReceipt.title} (SWR Compras).`
                    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer')
                    showToast('Dica: use "Baixar foto" para anexar a imagem no WhatsApp Web.')
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-3.5 py-2 text-xs font-bold text-white hover:brightness-95"
                >
                  WhatsApp / Enviar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-xl ring-1 ring-white/10 dark:bg-brand-700">
          {toast}
        </div>
      )}
    </div>
  )
}
