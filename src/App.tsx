import {
  CheckCircle2,
  Circle,
  Cloud,
  CloudOff,
  Copy,
  ExternalLink,
  History,
  ListChecks,
  Loader2,
  LogOut,
  Menu,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  Shield,
  ShoppingCart,
  Sparkles,
  Store,
  Sun,
  Tag,
  Trash2,
  TrendingDown,
  Wallet,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AdminUsersModal } from './components/AdminUsersModal'
import { AuthGateScreen } from './components/AuthGateScreen'
import { CategoryDonutChart, type DonutCategoryEntry } from './components/CategoryDonutChart'
import { ItemModal } from './components/ItemModal'
import { NewListModal } from './components/NewListModal'
import { ProfileModal } from './components/ProfileModal'
import { SwrComprasLogo } from './components/SwrComprasLogo'
import {
  downloadComprasCloudBackup,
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
  uploadComprasCloudBackup,
  type AuthSession,
} from './services/supabaseService'
import {
  formatCurrency,
  formatShortDate,
  generateUuid,
  getCategoryColor,
  type BackupItem,
  type BackupOffer,
  type BackupSession,
  type LocalBackupSnapshot,
} from './types/compras'

type ActiveTab = 'lists' | 'history' | 'prices' | 'offers'

export default function App() {
  const [authSession, setAuthSession] = useState<AuthSession | null>(getStoredAuthSession)
  const [authChecking, setAuthChecking] = useState<boolean>(() => Boolean(getStoredAuthSession()))
  const [snapshot, setSnapshot] = useState<LocalBackupSnapshot>(loadLocalSnapshot)
  const [theme, setTheme] = useState<'light' | 'dark'>(loadTheme)
  const [avatarDataUrl, setAvatarDataUrl] = useState<string>(loadAvatar)

  const [activeTab, setActiveTab] = useState<ActiveTab>('lists')
  const [selectedSessionId, setSelectedSessionId] = useState<number | null>(null)
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)
  const [selectedHistoryId, setSelectedHistoryId] = useState<number | null>(null)
  const [searchTerm, setSearchTerm] = useState('')

  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle')
  const [syncError, setSyncError] = useState<string | null>(null)

  const [isItemModalOpen, setIsItemModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<BackupItem | null>(null)
  const [isNewListOpen, setIsNewListOpen] = useState(false)
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false)
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const initialPullDoneRef = useRef(false)
  const skipNextUploadRef = useRef(false)
  const lastSyncedAtRef = useRef<string | null>(null)
  const isUploadingRef = useRef(false)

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

  // Pull inicial do Supabase (mesma tabela user_backups do APK!)
  useEffect(() => {
    if (!isAuthorized || !authSession || initialPullDoneRef.current) return
    initialPullDoneRef.current = true
    setSyncStatus('syncing')
    setSyncError(null)

    downloadComprasCloudBackup(authSession)
      .then((res) => {
        if (res.found && res.snapshot) {
          skipNextUploadRef.current = true
          lastSyncedAtRef.current = res.updatedAt
          setSnapshot(res.snapshot)
          setSyncStatus('synced')
        } else {
          setSyncStatus('synced')
        }
      })
      .catch((err) => {
        setSyncStatus('error')
        setSyncError(err instanceof Error ? err.message : 'Erro ao buscar dados da nuvem.')
      })
  }, [isAuthorized, authSession])

  // Auto-pull silencioso ao voltar para a aba ou a cada 20s (pega mudanças do APK automaticamente)
  useEffect(() => {
    if (!isAuthorized || !authSession) return

    const pullIfNewer = () => {
      if (document.visibilityState !== 'visible' || isUploadingRef.current) return
      downloadComprasCloudBackup(authSession)
        .then((res) => {
          if (!res.found || !res.snapshot || !res.updatedAt) return
          if (!lastSyncedAtRef.current || res.updatedAt > lastSyncedAtRef.current) {
            skipNextUploadRef.current = true
            lastSyncedAtRef.current = res.updatedAt
            setSnapshot(res.snapshot)
            setSyncStatus('synced')
          }
        })
        .catch(() => {})
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible') pullIfNewer()
    }
    window.addEventListener('focus', pullIfNewer)
    document.addEventListener('visibilitychange', onVisibility)
    const interval = window.setInterval(pullIfNewer, 20_000)

    return () => {
      window.removeEventListener('focus', pullIfNewer)
      document.removeEventListener('visibilitychange', onVisibility)
      window.clearInterval(interval)
    }
  }, [isAuthorized, authSession])

  // Auto-upload para o Supabase quando o usuário edita algo na Web
  useEffect(() => {
    if (!isAuthorized || !authSession || !initialPullDoneRef.current) return
    if (skipNextUploadRef.current) {
      skipNextUploadRef.current = false
      return
    }
    const timer = window.setTimeout(() => {
      isUploadingRef.current = true
      setSyncStatus('syncing')
      setSyncError(null)
      uploadComprasCloudBackup(authSession, snapshot)
        .then((res) => {
          lastSyncedAtRef.current = res.syncedAt
          setSyncStatus('synced')
        })
        .catch((err) => {
          setSyncStatus('error')
          setSyncError(err instanceof Error ? err.message : 'Erro ao salvar na nuvem.')
        })
        .finally(() => {
          isUploadingRef.current = false
        })
    }, 1200)
    return () => window.clearTimeout(timer)
  }, [snapshot, isAuthorized, authSession])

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
        .sort((a, b) => (b.completed_at || b.created_at).localeCompare(a.completed_at || a.created_at)),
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
      .sort((a, b) => a.checked - b.checked || b.created_at.localeCompare(a.created_at))
  }, [snapshot.items, currentSession])

  const filteredCurrentItems = useMemo(() => {
    return currentSessionItems.filter((it) => {
      if (selectedCategory && (it.category || 'Outros') !== selectedCategory) return false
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
  }, [currentSessionItems, selectedCategory, searchTerm])

  const activeListStats = useMemo(() => {
    let total = 0
    let checkedCount = 0
    for (const it of currentSessionItems) {
      total += (Number(it.price) || 0) * (Number(it.quantity) || 1)
      if (it.checked) checkedCount += 1
    }
    return {
      total,
      totalItems: currentSessionItems.length,
      checkedCount,
      pendingCount: currentSessionItems.length - checkedCount,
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
          prices: [it.price],
          latestPrice: it.price,
        })
      } else {
        existing.prices.push(it.price)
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

  async function handlePullFromCloud() {
    if (!authSession) return
    setSyncStatus('syncing')
    setSyncError(null)
    try {
      const res = await downloadComprasCloudBackup(authSession)
      if (res.found && res.snapshot) {
        skipNextUploadRef.current = true
        setSnapshot(res.snapshot)
        setSyncStatus('synced')
        showToast('Dados atualizados do APK / Supabase!')
      } else {
        setSyncStatus('synced')
        showToast('Nenhum backup encontrado na nuvem ainda.')
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao atualizar.'
      setSyncStatus('error')
      setSyncError(msg)
      showToast(msg)
    }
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

  function handleCreateList(listName: string, storeName: string) {
    const nextId = snapshot.sessions.reduce((max, s) => Math.max(max, s.id), 0) + 1
    const newSession: BackupSession = {
      id: nextId,
      list_name: listName,
      store_name: storeName,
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
            image_uri: null,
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
        items: prev.items.map((it) => (it.uuid === editingUuid ? { ...it, ...data } : it)),
      }))
      showToast('Produto atualizado.')
    } else {
      const newItem: BackupItem = {
        uuid: generateUuid(),
        session_id: targetSessionId,
        ...data,
        image_uri: null,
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

  function handleToggleItemChecked(uuid: string | null, idxFallback: number) {
    setSnapshot((prev) => ({
      ...prev,
      items: prev.items.map((it, idx) => {
        const match = uuid ? it.uuid === uuid : idx === idxFallback
        return match ? { ...it, checked: it.checked ? 0 : 1 } : it
      }),
    }))
  }

  function handleDeleteItem(item: BackupItem) {
    if (!window.confirm(`Remover "${item.product_name}" da lista?`)) return
    setSnapshot((prev) => ({
      ...prev,
      items: prev.items.filter((it) => it !== item),
    }))
    showToast('Produto removido.')
  }

  function handleCompleteSession() {
    if (!currentSession) return
    if (
      !window.confirm(
        `Finalizar "${currentSession.list_name}" e mover para o Histórico de Compras?`,
      )
    ) {
      return
    }
    setSnapshot((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) =>
        s.id === currentSession.id
          ? {
              ...s,
              status: 'completed',
              is_active: 0,
              completed_at: new Date().toISOString(),
            }
          : s,
      ),
    }))
    setSelectedSessionId(null)
    showToast('Compra finalizada e salva no Histórico!')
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
  ) {
    handleSaveItem({
      product_name: productName,
      brand,
      category,
      unit: 'un',
      quantity: 1,
      price,
      notes: '',
      checked: 0,
    })
  }

  function handleDeleteOffer(offer: BackupOffer) {
    setSnapshot((prev) => ({
      ...prev,
      savedOffers: prev.savedOffers.filter((o) => o !== offer),
    }))
    showToast('Oferta removida.')
  }

  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070c18] text-slate-300">
        <div className="flex flex-col items-center gap-3">
          <SwrComprasLogo />
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
            Conectando ao Supabase...
          </div>
        </div>
      </div>
    )
  }

  if (!isAuthorized) {
    return (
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
    )
  }

  const rawName = authSession?.profile?.fullName?.trim()
  const emailPrefix = authSession?.email?.split('@')[0] ?? 'Usuário'
  const firstName = rawName
    ? rawName.split(/\s+/)[0]
    : emailPrefix.charAt(0).toUpperCase() + emailPrefix.slice(1)
  const userInitial = firstName.charAt(0).toUpperCase()

  const navItems: { id: ActiveTab; label: string; icon: typeof ListChecks; badge?: number }[] = [
    { id: 'lists', label: 'Listas & Carrinho', icon: ListChecks, badge: activeSessions.length },
    { id: 'history', label: 'Histórico', icon: History, badge: completedSessions.length },
    { id: 'prices', label: 'Preços & Frequentes', icon: TrendingDown },
    { id: 'offers', label: 'Ofertas Salvas', icon: Tag, badge: snapshot.savedOffers.length },
  ]

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-1 pt-1">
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
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">
            Navegação
          </p>
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon
              const isActive = activeTab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id)
                    setSelectedCategory(null)
                    setIsMobileMenuOpen(false)
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm transition ${
                    isActive
                      ? 'bg-emerald-500/15 font-semibold text-emerald-600 ring-1 ring-emerald-500/25 dark:text-emerald-400'
                      : 'font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {item.badge}
                    </span>
                  )}
                </button>
              )
            })}

            {authSession?.profile?.role === 'admin' && (
              <button
                type="button"
                onClick={() => {
                  setIsAdminModalOpen(true)
                  setIsMobileMenuOpen(false)
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-white"
              >
                <Shield className="h-4 w-4 text-emerald-500" />
                Usuários (Admin)
              </button>
            )}
          </nav>
        </div>

        {/* Ecossistema SWR */}
        <div>
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">
            Ecossistema SWR
          </p>
          <a
            href="https://lobopmw.github.io/swr-financas/"
            className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-blue-400 hover:text-blue-600 dark:border-slate-800 dark:bg-[#0d1424] dark:text-slate-300 dark:hover:border-blue-500/40 dark:hover:text-blue-400"
          >
            <span className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-blue-500" />
              Abrir SWR Finanças
            </span>
            <ExternalLink className="h-3.5 w-3.5 opacity-60" />
          </a>
        </div>
      </div>

      {/* Rodapé da sidebar */}
      <div className="space-y-3 pt-4">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800/80 dark:bg-[#0d1424]">
          <p className="mb-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Resumo rápido
          </p>
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Compras salvas</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {completedSessions.length}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Total histórico</span>
              <span className="font-bold text-emerald-500">
                {formatCurrency(historySummary.totalSpent)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 dark:border-slate-800/80 dark:bg-[#0d1424]">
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
                className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-emerald-500/40"
              />
            ) : (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-700 text-xs font-bold text-white">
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

  return (
    <div className="flex min-h-screen bg-slate-100 text-slate-900 transition-colors dark:bg-[#070c18] dark:text-slate-100">
      {/* Sidebar Desktop */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-slate-200 bg-white dark:border-slate-800/80 dark:bg-[#0a101f] lg:block">
        {sidebarContent}
      </aside>

      {/* Drawer Mobile */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-slate-950/70 backdrop-blur-xs lg:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        >
          <aside
            className="h-full w-72 border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0a101f]"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Área Principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header Mobile */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0a101f]/95 lg:hidden">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 dark:border-slate-800 dark:text-slate-300"
            >
              <Menu className="h-5 w-5" />
            </button>
            <SwrComprasLogo />
          </div>
          <button
            type="button"
            onClick={() => setIsProfileModalOpen(true)}
            className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1 pl-1 pr-2.5 dark:border-slate-800 dark:bg-slate-900"
          >
            {avatarDataUrl ? (
              <img src={avatarDataUrl} alt={firstName} className="h-6 w-6 rounded-full object-cover" />
            ) : (
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-bold text-white">
                {userInitial}
              </span>
            )}
            <span className="text-xs font-semibold text-slate-800 dark:text-white">{firstName}</span>
          </button>
        </header>

        <main className="w-full flex-1 space-y-5 px-4 py-5 sm:px-6 lg:px-8 2xl:px-10">
          {/* Hero Header Card */}
          <section className="rounded-2xl border border-slate-200 bg-gradient-to-r from-white via-slate-50 to-emerald-50/60 p-5 shadow-xs dark:border-slate-800/80 dark:bg-gradient-to-r dark:from-[#0f172a] dark:via-[#0d1629] dark:to-[#0c2229] sm:p-6">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <div className="space-y-3">
                <div>
                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                    {activeTab === 'lists' && 'Listas & Carrinho'}
                    {activeTab === 'history' && 'Histórico de Compras'}
                    {activeTab === 'prices' && 'Preços & Frequentes'}
                    {activeTab === 'offers' && 'Ofertas Salvas'}
                  </h1>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
                    Olá, <strong className="text-slate-700 dark:text-slate-200">{firstName}</strong> ·
                    Sincronizado diretamente com o seu aplicativo Android SWR Compras
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePullFromCloud}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
                      syncStatus === 'error'
                        ? 'bg-rose-500/15 text-rose-500 ring-1 ring-rose-500/30'
                        : 'bg-emerald-500/12 text-emerald-700 ring-1 ring-emerald-500/25 hover:bg-emerald-500/20 dark:text-emerald-300'
                    }`}
                  >
                    {syncStatus === 'syncing' ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : syncStatus === 'error' ? (
                      <CloudOff className="h-3 w-3" />
                    ) : (
                      <Cloud className="h-3 w-3" />
                    )}
                    {syncStatus === 'syncing'
                      ? 'Sincronizando...'
                      : syncStatus === 'error'
                        ? 'Erro na nuvem'
                        : 'APK ↔ Web sincronizado'}
                  </button>

                  <button
                    type="button"
                    onClick={handlePullFromCloud}
                    className="inline-flex items-center gap-1.5 rounded-full bg-slate-200/70 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Atualizar do celular
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                  className="rounded-xl border border-slate-200 bg-white/90 p-2.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700/80 dark:bg-[#090f1d] dark:text-slate-300 dark:hover:bg-slate-800"
                  title="Alternar tema"
                >
                  {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => setIsNewListOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#090f1d] dark:text-slate-200 dark:hover:bg-slate-800"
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
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-emerald-600/25 transition hover:bg-emerald-500"
                >
                  <Sparkles className="h-4 w-4" />
                  Adicionar produto
                </button>
              </div>
            </div>
          </section>

          {syncError && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-400">
              {syncError}
            </div>
          )}

          {/* 4 KPI Cards */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800/80 dark:bg-[#0d1424]">
              <div className="flex items-start justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Total da lista ativa
                </span>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-white">
                  <ShoppingCart className="h-4.5 w-4.5" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
                {formatCurrency(activeListStats.total)}
              </p>
              <p className="mt-1.5 text-xs font-medium text-emerald-500">
                {currentSession ? currentSession.list_name : 'Nenhuma lista ativa'}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800/80 dark:bg-[#0d1424]">
              <div className="flex items-start justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Itens no carrinho
                </span>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500 text-white">
                  <ListChecks className="h-4.5 w-4.5" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
                {activeListStats.checkedCount} / {activeListStats.totalItems}
              </p>
              <p className="mt-1.5 text-xs font-medium text-blue-400">
                {activeListStats.pendingCount}{' '}
                {activeListStats.pendingCount === 1 ? 'item faltando' : 'itens faltando'}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800/80 dark:bg-[#0d1424]">
              <div className="flex items-start justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Histórico total
                </span>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500 text-white">
                  <History className="h-4.5 w-4.5" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
                {formatCurrency(historySummary.totalSpent)}
              </p>
              <p className="mt-1.5 text-xs font-medium text-violet-400">
                {completedSessions.length}{' '}
                {completedSessions.length === 1 ? 'compra concluída' : 'compras concluídas'}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800/80 dark:bg-[#0d1424]">
              <div className="flex items-start justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Ofertas & Preços
                </span>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500 text-white">
                  <Tag className="h-4.5 w-4.5" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
                {snapshot.savedOffers.length} ofertas
              </p>
              <p className="mt-1.5 text-xs font-medium text-amber-400">
                {monitoredPrices.length} produtos com histórico de preço
              </p>
            </div>
          </section>

          {/* CONTEÚDO POR ABA */}
          {activeTab === 'lists' && (
            <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7 xl:col-span-8">
                {/* Seletor de listas ativas */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800/80 dark:bg-[#0d1424]">
                  <div className="flex flex-wrap items-center gap-2">
                    {activeSessions.length === 0 ? (
                      <span className="text-xs text-slate-400">
                        Nenhuma lista ativa. Crie uma nova lista para começar.
                      </span>
                    ) : (
                      activeSessions.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setSelectedSessionId(s.id)
                            setSelectedCategory(null)
                          }}
                          className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                            currentSession?.id === s.id
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                          }`}
                        >
                          <Store className="h-3.5 w-3.5" />
                          {s.list_name}
                        </button>
                      ))
                    )}
                  </div>

                  {currentSession && currentSessionItems.length > 0 && (
                    <button
                      type="button"
                      onClick={handleCompleteSession}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Finalizar compra
                    </button>
                  )}
                </div>

                {/* Lista de produtos */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800/80 dark:bg-[#0d1424]">
                  <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                        {currentSession
                          ? `${currentSession.list_name} · ${currentSession.store_name}`
                          : 'Itens da lista'}
                      </h2>
                      {selectedCategory && (
                        <button
                          type="button"
                          onClick={() => setSelectedCategory(null)}
                          className="mt-1 text-xs font-medium text-emerald-500 hover:underline"
                        >
                          Filtrando por {selectedCategory} (limpar)
                        </button>
                      )}
                    </div>

                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Buscar produto..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#070c18] dark:text-white sm:w-56"
                    />
                  </div>

                  {filteredCurrentItems.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 py-12 text-center dark:border-slate-800">
                      <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                        Nenhum produto nesta lista ainda
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        Clique em &ldquo;Adicionar produto&rdquo; ou atualize do celular.
                      </p>
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {filteredCurrentItems.map((item, idx) => {
                        const isChecked = Boolean(item.checked)
                        const subtotal = (Number(item.price) || 0) * (Number(item.quantity) || 1)
                        return (
                          <li
                            key={item.uuid || `${item.product_name}-${idx}`}
                            className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                          >
                            <div className="flex min-w-0 items-start gap-3">
                              <button
                                type="button"
                                onClick={() => handleToggleItemChecked(item.uuid, idx)}
                                className="mt-0.5 shrink-0 text-slate-400 hover:text-emerald-500"
                              >
                                {isChecked ? (
                                  <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                                ) : (
                                  <Circle className="h-5 w-5" />
                                )}
                              </button>

                              <div className="min-w-0">
                                <p
                                  className={`truncate text-sm font-semibold ${
                                    isChecked
                                      ? 'text-slate-400 line-through dark:text-slate-500'
                                      : 'text-slate-900 dark:text-white'
                                  }`}
                                >
                                  {item.product_name}
                                  {item.brand ? (
                                    <span className="ml-1.5 font-normal text-slate-500">
                                      ({item.brand})
                                    </span>
                                  ) : null}
                                </p>
                                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                                  <span
                                    className="rounded-full px-2 py-0.5 text-[10px] font-semibold text-white"
                                    style={{ backgroundColor: getCategoryColor(item.category) }}
                                  >
                                    {item.category || 'Outros'}
                                  </span>
                                  <span className="text-slate-500 dark:text-slate-400">
                                    {item.quantity} {item.unit || 'un'}
                                    {item.price > 0 ? ` × ${formatCurrency(item.price)}` : ''}
                                  </span>
                                  {item.notes && (
                                    <span className="text-slate-400">· {item.notes}</span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              <span className="text-sm font-bold text-slate-900 dark:text-white">
                                {subtotal > 0 ? formatCurrency(subtotal) : '—'}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingItem(item)
                                  setIsItemModalOpen(true)
                                }}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteItem(item)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>
              </div>

              <div className="lg:sticky lg:top-6 lg:col-span-5 xl:col-span-4">
                <CategoryDonutChart
                  title="Lista por categoria"
                  entries={currentListCategoryEntries}
                  selectedCategory={selectedCategory}
                  onSelectCategory={setSelectedCategory}
                />
              </div>
            </div>
          )}

          {activeTab === 'history' && (
            <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-7 xl:col-span-8">
                {completedSessions.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white py-14 text-center dark:border-slate-800/80 dark:bg-[#0d1424]">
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
                        className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800/80 dark:bg-[#0d1424]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <h3 className="text-base font-bold text-slate-900 dark:text-white">
                              {session.store_name || session.list_name}
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {session.list_name} · {formatShortDate(session.completed_at || session.created_at)} ·{' '}
                              {stats.count} itens
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-lg font-extrabold text-emerald-500">
                              {formatCurrency(stats.total)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDuplicateSessionToActive(session)}
                              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                              title="Repetir esta compra como nova lista"
                            >
                              <Copy className="h-3.5 w-3.5" />
                              Repetir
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
                          <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100 pt-3 dark:divide-slate-800 dark:border-slate-800">
                            {sessionItems.map((it, idx) => (
                              <li
                                key={it.uuid || idx}
                                className="flex items-center justify-between py-2 text-xs"
                              >
                                <span className="text-slate-700 dark:text-slate-200">
                                  <strong>{it.product_name}</strong>{' '}
                                  <span className="text-slate-400">
                                    ({it.quantity} {it.unit})
                                  </span>
                                </span>
                                <span className="font-semibold text-slate-900 dark:text-white">
                                  {formatCurrency((it.price || 0) * (it.quantity || 1))}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )
                  })
                )}
              </div>

              <div className="lg:sticky lg:top-6 lg:col-span-5 xl:col-span-4">
                <CategoryDonutChart
                  title="Histórico por categoria"
                  subtitle="Distribuição de gastos nas compras concluídas"
                  entries={historySummary.categoryEntries}
                  selectedCategory={selectedCategory}
                  onSelectCategory={setSelectedCategory}
                />
              </div>
            </div>
          )}

          {activeTab === 'prices' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800/80 dark:bg-[#0d1424]">
              <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-white">
                Produtos frequentes e histórico de preços
              </h2>
              {monitoredPrices.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  Adicione preços aos produtos para acompanhar o menor e o preço médio.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {monitoredPrices.map((p) => (
                    <div
                      key={`${p.productName}-${p.brand}`}
                      className="flex flex-col justify-between rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-slate-900 dark:text-white">
                              {p.productName}
                            </p>
                            {p.brand && <p className="text-xs text-slate-400">{p.brand}</p>}
                          </div>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {p.count}x
                          </span>
                        </div>
                        <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2.5 text-center dark:bg-[#070c18]">
                          <div>
                            <p className="text-[10px] text-slate-400">Último</p>
                            <p className="text-xs font-bold text-slate-900 dark:text-white">
                              {formatCurrency(p.latestPrice)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] text-slate-400">Menor</p>
                            <p className="text-xs font-bold text-emerald-500">
                              {formatCurrency(p.minPrice)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] text-slate-400">Médio</p>
                            <p className="text-xs font-bold text-blue-400">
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
                          )
                        }
                        className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600/15 py-2 text-xs font-semibold text-emerald-600 hover:bg-emerald-600/25 dark:text-emerald-400"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Adicionar à lista ativa
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'offers' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800/80 dark:bg-[#0d1424]">
              <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-white">
                Ofertas salvas ({snapshot.savedOffers.length})
              </h2>
              {snapshot.savedOffers.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  Nenhuma oferta salva sincronizada do aplicativo ainda.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {snapshot.savedOffers.map((offer, idx) => (
                    <div
                      key={`${offer.product_name}-${idx}`}
                      className="flex flex-col justify-between rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                    >
                      <div>
                        <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-500">
                          {offer.store_name}
                        </span>
                        <p className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                          {offer.product_name}
                        </p>
                        {offer.brand && <p className="text-xs text-slate-400">{offer.brand}</p>}
                        <p className="mt-2 text-lg font-extrabold text-emerald-500">
                          {formatCurrency(offer.price)}
                        </p>
                      </div>

                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            handleQuickAddToCurrentList(
                              offer.product_name,
                              offer.brand,
                              'Outros',
                              offer.price,
                            )
                          }
                          className="flex-1 rounded-lg bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                        >
                          + Lista ativa
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteOffer(offer)}
                          className="rounded-lg bg-rose-500/10 p-2 text-rose-500 hover:bg-rose-500/20"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Modais */}
      <ItemModal
        isOpen={isItemModalOpen}
        editingItem={editingItem}
        onClose={() => {
          setIsItemModalOpen(false)
          setEditingItem(null)
        }}
        onSave={handleSaveItem}
      />

      <NewListModal
        isOpen={isNewListOpen}
        onClose={() => setIsNewListOpen(false)}
        onCreate={handleCreateList}
      />

      {authSession && (
        <>
          <AdminUsersModal
            isOpen={isAdminModalOpen}
            session={authSession}
            onClose={() => setIsAdminModalOpen(false)}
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

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-xl ring-1 ring-white/10 dark:bg-emerald-600">
          {toast}
        </div>
      )}
    </div>
  )
}
