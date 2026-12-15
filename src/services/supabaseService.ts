import type { LocalBackupSnapshot } from '../types/compras'

export const SUPABASE_URL = 'https://shrfbvhyrjojgnfhjeei.supabase.co'
export const SUPABASE_PUBLISHABLE_KEY =
  'sb_publishable_kP-v85RtOgpvaArWEov0Og_S6WE6lOR'

const AUTH_SESSION_KEY = 'swr_compras_web_auth_session_v1'
const LOCAL_SNAPSHOT_KEY = 'swr_compras_web_snapshot_v1'
const THEME_KEY = 'swr_compras_web_theme_v1'
const AVATAR_KEY = 'swr_compras_web_avatar_v1'

export interface UserProfile {
  id: string
  email: string
  fullName: string
  role: 'admin' | 'user'
  isActive: boolean
  createdAt?: string
}

export interface AuthSession {
  accessToken: string
  refreshToken: string
  expiresAt: number
  userId: string
  email: string
  profile: UserProfile | null
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs = 8000,
): Promise<Response> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Tempo esgotado ao conectar ao Supabase.')
    }
    throw new Error('Sem resposta do Supabase no momento.')
  } finally {
    window.clearTimeout(timer)
  }
}

function baseHeaders(accessToken?: string): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: SUPABASE_PUBLISHABLE_KEY,
    'Content-Type': 'application/json',
  }
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`
  }
  return headers
}

async function parseError(resp: Response, fallback: string): Promise<string> {
  try {
    const data = await resp.json()
    const raw =
      data?.msg || data?.error_description || data?.message || data?.error || ''
    if (typeof raw === 'string' && raw.trim()) {
      const lower = raw.toLowerCase()
      if (lower.includes('invalid login credentials')) return 'E-mail ou senha incorretos.'
      if (lower.includes('email not confirmed')) {
        return 'Confirme seu e-mail pelo link enviado antes de entrar.'
      }
      if (lower.includes('user already registered')) {
        return 'Este e-mail já está cadastrado. Tente fazer login.'
      }
      if (lower.includes('password should be at least')) {
        return 'A senha deve ter pelo menos 6 caracteres.'
      }
      return raw
    }
  } catch {
    // ignore
  }
  return fallback
}

export function loadTheme(): 'light' | 'dark' {
  const val = localStorage.getItem(THEME_KEY)
  return val === 'light' ? 'light' : 'dark'
}

export function saveTheme(theme: 'light' | 'dark'): void {
  localStorage.setItem(THEME_KEY, theme)
}

export function loadAvatar(): string {
  return localStorage.getItem(AVATAR_KEY) ?? ''
}

export function saveAvatar(dataUrl: string): void {
  if (dataUrl) localStorage.setItem(AVATAR_KEY, dataUrl)
  else localStorage.removeItem(AVATAR_KEY)
}

export function createEmptySnapshot(): LocalBackupSnapshot {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    sessions: [
      {
        id: 1,
        list_name: 'Lista da Semana',
        store_name: 'Supermercado',
        status: 'active',
        is_active: 1,
        created_at: new Date().toISOString(),
        completed_at: null,
        payments_json: '[]',
      },
    ],
    items: [],
    savedOffers: [],
  }
}

export function loadLocalSnapshot(): LocalBackupSnapshot {
  try {
    const raw = localStorage.getItem(LOCAL_SNAPSHOT_KEY)
    if (!raw) return createEmptySnapshot()
    const parsed = JSON.parse(raw) as LocalBackupSnapshot
    if (parsed && Array.isArray(parsed.sessions) && Array.isArray(parsed.items)) {
      return {
        version: parsed.version ?? 1,
        exportedAt: parsed.exportedAt ?? new Date().toISOString(),
        sessions: parsed.sessions,
        items: parsed.items,
        savedOffers: Array.isArray(parsed.savedOffers) ? parsed.savedOffers : [],
      }
    }
  } catch {
    // ignore
  }
  return createEmptySnapshot()
}

export function saveLocalSnapshot(snapshot: LocalBackupSnapshot): void {
  localStorage.setItem(LOCAL_SNAPSHOT_KEY, JSON.stringify(snapshot))
}

export function getStoredAuthSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(AUTH_SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as AuthSession
    if (parsed && parsed.accessToken && parsed.userId) return parsed
  } catch {
    // ignore
  }
  return null
}

function saveAuthSession(session: AuthSession | null): void {
  if (session) localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session))
  else localStorage.removeItem(AUTH_SESSION_KEY)
}

export async function refreshAccessTokenIfNeeded(
  session: AuthSession,
): Promise<AuthSession> {
  if (Date.now() < session.expiresAt - 120_000) return session
  if (!session.refreshToken) return session

  let resp: Response
  try {
    resp = await fetchWithTimeout(
      `${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`,
      {
        method: 'POST',
        headers: baseHeaders(),
        body: JSON.stringify({ refresh_token: session.refreshToken }),
      },
      7000,
    )
  } catch {
    return session
  }
  if (!resp.ok) return session
  const data = await resp.json()
  const updated: AuthSession = {
    ...session,
    accessToken: data.access_token || session.accessToken,
    refreshToken: data.refresh_token || session.refreshToken,
    expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000,
  }
  saveAuthSession(updated)
  return updated
}

export async function fetchMyProfile(session: AuthSession): Promise<UserProfile | null> {
  const fresh = await refreshAccessTokenIfNeeded(session)
  let resp: Response
  try {
    resp = await fetchWithTimeout(
      `${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(
        fresh.userId,
      )}&select=id,email,full_name,role,is_active,created_at`,
      { method: 'GET', headers: baseHeaders(fresh.accessToken) },
      7000,
    )
  } catch {
    return fresh.profile
  }
  if (!resp.ok) return fresh.profile
  const rows = await resp.json()
  if (!Array.isArray(rows) || rows.length === 0) return null
  const row = rows[0]
  const profile: UserProfile = {
    id: row.id,
    email: row.email || fresh.email,
    fullName: row.full_name || '',
    role: row.role === 'admin' ? 'admin' : 'user',
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
  }
  saveAuthSession({ ...fresh, profile })
  return profile
}

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<{ session: AuthSession; profile: UserProfile | null }> {
  const resp = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: baseHeaders(),
    body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
  })
  if (!resp.ok) throw new Error(await parseError(resp, 'Não foi possível entrar.'))
  const data = await resp.json()
  const session: AuthSession = {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000,
    userId: data.user?.id,
    email: data.user?.email || email.trim().toLowerCase(),
    profile: null,
  }
  saveAuthSession(session)
  const profile = await fetchMyProfile(session)
  return { session: { ...session, profile }, profile }
}

export async function signUpWithEmail(
  fullName: string,
  email: string,
  password: string,
): Promise<{ session: AuthSession | null; needsEmailConfirmation: boolean }> {
  const resp = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
    method: 'POST',
    headers: baseHeaders(),
    body: JSON.stringify({
      email: email.trim().toLowerCase(),
      password,
      data: { full_name: fullName.trim() },
    }),
  })
  if (!resp.ok) throw new Error(await parseError(resp, 'Não foi possível criar a conta.'))
  const data = await resp.json()
  if (!data.access_token) return { session: null, needsEmailConfirmation: true }
  const session: AuthSession = {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000,
    userId: data.user?.id,
    email: data.user?.email || email.trim().toLowerCase(),
    profile: null,
  }
  saveAuthSession(session)
  const profile = await fetchMyProfile(session)
  return { session: { ...session, profile }, needsEmailConfirmation: false }
}

export async function signOutAccount(): Promise<void> {
  const current = getStoredAuthSession()
  if (current?.accessToken) {
    fetch(`${SUPABASE_URL}/auth/v1/logout`, {
      method: 'POST',
      headers: baseHeaders(current.accessToken),
    }).catch(() => {})
  }
  saveAuthSession(null)
}

export async function updateMyFullName(
  session: AuthSession,
  fullName: string,
): Promise<UserProfile | null> {
  const fresh = await refreshAccessTokenIfNeeded(session)
  const cleanName = fullName.trim()
  const resp = await fetch(
    `${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(fresh.userId)}`,
    {
      method: 'PATCH',
      headers: { ...baseHeaders(fresh.accessToken), Prefer: 'return=minimal' },
      body: JSON.stringify({ full_name: cleanName, updated_at: new Date().toISOString() }),
    },
  )
  if (!resp.ok) throw new Error(await parseError(resp, 'Não foi possível atualizar seu nome.'))
  const updatedProfile: UserProfile | null = fresh.profile
    ? { ...fresh.profile, fullName: cleanName }
    : null
  saveAuthSession({ ...fresh, profile: updatedProfile })
  return updatedProfile
}

// --- Admin ---

export async function adminListAllUsers(session: AuthSession): Promise<UserProfile[]> {
  const fresh = await refreshAccessTokenIfNeeded(session)
  const resp = await fetch(
    `${SUPABASE_URL}/rest/v1/profiles?select=id,email,full_name,role,is_active,created_at&order=created_at.desc`,
    { method: 'GET', headers: baseHeaders(fresh.accessToken) },
  )
  if (!resp.ok) throw new Error(await parseError(resp, 'Erro ao carregar usuários.'))
  const rows = await resp.json()
  if (!Array.isArray(rows)) return []
  return rows.map((row) => ({
    id: row.id,
    email: row.email || '',
    fullName: row.full_name || '',
    role: row.role === 'admin' ? 'admin' : 'user',
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
  }))
}

export async function adminUpdateUserAccess(
  session: AuthSession,
  targetUserId: string,
  updates: { isActive?: boolean; role?: 'admin' | 'user' },
): Promise<void> {
  const fresh = await refreshAccessTokenIfNeeded(session)
  const resp = await fetch(`${SUPABASE_URL}/rest/v1/rpc/admin_update_user_access`, {
    method: 'POST',
    headers: baseHeaders(fresh.accessToken),
    body: JSON.stringify({
      target_user_id: targetUserId,
      new_is_active: updates.isActive ?? null,
      new_role: updates.role ?? null,
    }),
  })
  if (!resp.ok) throw new Error(await parseError(resp, 'Erro ao atualizar acesso.'))
}

/** Só quem está pedindo acesso (is_active = false). Leve, para checar a cada minuto. */
export async function adminListPendingUsers(session: AuthSession): Promise<UserProfile[]> {
  const fresh = await refreshAccessTokenIfNeeded(session)
  const resp = await fetch(
    `${SUPABASE_URL}/rest/v1/profiles?is_active=eq.false&select=id,email,full_name,role,is_active,created_at&order=created_at.desc`,
    { method: 'GET', headers: baseHeaders(fresh.accessToken) },
  )
  if (!resp.ok) throw new Error(await parseError(resp, 'Erro ao carregar solicitações.'))
  const rows = await resp.json()
  if (!Array.isArray(rows)) return []
  return rows.map((row) => ({
    id: row.id,
    email: row.email || '',
    fullName: row.full_name || '',
    role: row.role === 'admin' ? 'admin' : 'user',
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
  }))
}

export interface AdminCreateUserResult {
  profile: UserProfile
  /** true quando o Supabase exige confirmar o e-mail antes do primeiro login. */
  needsEmailConfirmation: boolean
}

/**
 * Cria a conta pelo cadastro público (signup) SEM trocar a sessão do admin:
 * a resposta do signup é descartada (nada é salvo) e, em seguida, o admin
 * libera o acesso e define o papel pela RPC. A senha não é guardada.
 */
export async function adminCreateUser(
  adminSession: AuthSession,
  input: { fullName: string; email: string; password: string; role: 'admin' | 'user'; isActive: boolean },
): Promise<AdminCreateUserResult> {
  const cleanEmail = input.email.trim().toLowerCase()
  const cleanName = input.fullName.trim()
  const resp = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
    method: 'POST',
    headers: baseHeaders(),
    body: JSON.stringify({ email: cleanEmail, password: input.password, data: { full_name: cleanName } }),
  })
  if (!resp.ok) throw new Error(await parseError(resp, 'Não foi possível criar o usuário.'))
  const data = await resp.json()
  const user = data?.user ?? data
  const newUserId: string | undefined = user?.id
  if (!newUserId) throw new Error('Usuário criado, mas o servidor não devolveu o ID.')
  if (Array.isArray(user?.identities) && user.identities.length === 0) {
    throw new Error('Este e-mail já tem cadastro. Procure a pessoa na lista de usuários.')
  }
  const needsEmailConfirmation = !data?.access_token && !user?.email_confirmed_at && !user?.confirmed_at

  // O perfil é criado por gatilho no cadastro; tenta algumas vezes se ainda não existir.
  let lastErr: unknown = null
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await adminUpdateUserAccess(adminSession, newUserId, { isActive: input.isActive, role: input.role })
      lastErr = null
      break
    } catch (err) {
      lastErr = err
      await new Promise((r) => setTimeout(r, 700))
    }
  }
  if (lastErr) {
    throw new Error(
      'A conta foi criada, mas não consegui liberar o acesso agora. Ela aparece em "Solicitações pendentes": aprove por lá.',
    )
  }
  return {
    profile: {
      id: newUserId,
      email: cleanEmail,
      fullName: cleanName,
      role: input.role,
      isActive: input.isActive,
      createdAt: new Date().toISOString(),
    },
    needsEmailConfirmation,
  }
}

export async function adminDeleteUser(
  session: AuthSession,
  targetUserId: string,
): Promise<void> {
  const fresh = await refreshAccessTokenIfNeeded(session)
  const resp = await fetch(`${SUPABASE_URL}/rest/v1/rpc/admin_delete_user`, {
    method: 'POST',
    headers: baseHeaders(fresh.accessToken),
    body: JSON.stringify({ target_user_id: targetUserId }),
  })
  if (!resp.ok) throw new Error(await parseError(resp, 'Erro ao excluir usuário.'))
}

export async function adminSetUserPassword(
  session: AuthSession,
  targetUserId: string,
  newPassword: string,
): Promise<void> {
  if (!newPassword || newPassword.length < 6) {
    throw new Error('A nova senha precisa ter pelo menos 6 caracteres.')
  }
  const fresh = await refreshAccessTokenIfNeeded(session)

  // Própria senha: usa endpoint nativo do Supabase Auth (não depende de RPC)
  if (targetUserId === fresh.userId) {
    const resp = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      method: 'PUT',
      headers: baseHeaders(fresh.accessToken),
      body: JSON.stringify({ password: newPassword }),
    })
    if (!resp.ok) throw new Error(await parseError(resp, 'Erro ao alterar sua senha.'))
    return
  }

  // Senha de outro usuário: usa RPC segura (SECURITY DEFINER)
  const resp = await fetch(`${SUPABASE_URL}/rest/v1/rpc/admin_set_user_password`, {
    method: 'POST',
    headers: baseHeaders(fresh.accessToken),
    body: JSON.stringify({
      target_user_id: targetUserId,
      new_password: newPassword,
    }),
  })
  if (!resp.ok) {
    const msg = await parseError(resp, 'Erro ao alterar senha do usuário.')
    if (msg.toLowerCase().includes('admin_set_user_password') || resp.status === 404) {
      throw new Error(
        'Função admin_set_user_password ainda não criada no Supabase. Execute o SQL atualizado no SQL Editor.',
      )
    }
    throw new Error(msg)
  }
}

// --- Sincronização 100% compatível com o APK SWR Compras (public.user_backups) ---

export async function downloadComprasCloudBackup(
  session: AuthSession,
): Promise<{ found: boolean; updatedAt: string | null; snapshot: LocalBackupSnapshot | null }> {
  const fresh = await refreshAccessTokenIfNeeded(session)
  const resp = await fetchWithTimeout(
    `${SUPABASE_URL}/rest/v1/user_backups?user_id=eq.${encodeURIComponent(
      fresh.userId,
    )}&select=payload,updated_at`,
    { method: 'GET', headers: baseHeaders(fresh.accessToken) },
    9000,
  )
  if (!resp.ok) {
    throw new Error(await parseError(resp, 'Não foi possível buscar os dados do SWR Compras.'))
  }
  const rows = await resp.json()
  if (!Array.isArray(rows) || rows.length === 0 || !rows[0]?.payload) {
    return { found: false, updatedAt: null, snapshot: null }
  }
  const payload = rows[0].payload as LocalBackupSnapshot
  if (!Array.isArray(payload.sessions) || !Array.isArray(payload.items)) {
    return { found: false, updatedAt: null, snapshot: null }
  }
  return {
    found: true,
    updatedAt: rows[0].updated_at || payload.exportedAt || new Date().toISOString(),
    snapshot: {
      version: payload.version ?? 1,
      exportedAt: payload.exportedAt ?? new Date().toISOString(),
      sessions: payload.sessions,
      items: payload.items,
      savedOffers: Array.isArray(payload.savedOffers) ? payload.savedOffers : [],
    },
  }
}

export async function uploadComprasCloudBackup(
  session: AuthSession,
  snapshot: LocalBackupSnapshot,
): Promise<{ syncedAt: string }> {
  const fresh = await refreshAccessTokenIfNeeded(session)
  const nowIso = new Date().toISOString()
  const payload: LocalBackupSnapshot = {
    ...snapshot,
    version: 1,
    exportedAt: nowIso,
  }
  const resp = await fetchWithTimeout(
    `${SUPABASE_URL}/rest/v1/user_backups?on_conflict=user_id`,
    {
      method: 'POST',
      headers: {
        ...baseHeaders(fresh.accessToken),
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify({
        user_id: fresh.userId,
        payload,
        updated_at: nowIso,
      }),
    },
    10000,
  )
  if (!resp.ok) {
    throw new Error(await parseError(resp, 'Não foi possível salvar no Supabase.'))
  }
  return { syncedAt: nowIso }
}

// Último estado sincronizado com a nuvem (base da mesclagem), por usuário.
const SYNC_BASE_PREFIX = 'swr_compras_web_sync_base_v2_'

export function loadComprasSyncBase(userId: string): {
  snapshot: LocalBackupSnapshot | null
  remoteUpdatedAt: string | null
} {
  try {
    const raw = localStorage.getItem(SYNC_BASE_PREFIX + userId)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && parsed.snapshot && Array.isArray(parsed.snapshot.items)) {
        return { snapshot: parsed.snapshot, remoteUpdatedAt: parsed.remoteUpdatedAt ?? null }
      }
    }
  } catch {
    // ignore
  }
  return { snapshot: null, remoteUpdatedAt: null }
}

export function saveComprasSyncBase(
  userId: string,
  snapshot: LocalBackupSnapshot,
  remoteUpdatedAt: string | null,
): void {
  try {
    localStorage.setItem(SYNC_BASE_PREFIX + userId, JSON.stringify({ snapshot, remoteUpdatedAt }))
  } catch {
    // sem espaço: a próxima sincronização faz união (não perde dados)
    localStorage.removeItem(SYNC_BASE_PREFIX + userId)
  }
}

/** Só a data do backup na nuvem. undefined = não existe backup. */
export async function getComprasCloudUpdatedAt(
  session: AuthSession,
): Promise<string | null | undefined> {
  const fresh = await refreshAccessTokenIfNeeded(session)
  const resp = await fetchWithTimeout(
    `${SUPABASE_URL}/rest/v1/user_backups?user_id=eq.${encodeURIComponent(
      fresh.userId,
    )}&select=updated_at`,
    { method: 'GET', headers: baseHeaders(fresh.accessToken) },
    9000,
  )
  if (!resp.ok) throw new Error(await parseError(resp, 'Não foi possível consultar a nuvem.'))
  const rows = await resp.json()
  if (!Array.isArray(rows) || rows.length === 0) return undefined
  return rows[0]?.updated_at ?? null
}

/**
 * Grava o backup SÓ se a nuvem ainda estiver como da última leitura
 * (expectedUpdatedAt). null = criar a linha. ok=false = outro aparelho gravou antes.
 */
export async function putComprasCloudBackup(
  session: AuthSession,
  snapshot: LocalBackupSnapshot,
  expectedUpdatedAt: string | null,
): Promise<{ ok: boolean; updatedAt: string | null }> {
  const fresh = await refreshAccessTokenIfNeeded(session)
  const nowIso = new Date().toISOString()
  const payload: LocalBackupSnapshot = { ...snapshot, version: snapshot.version || 1, exportedAt: nowIso }
  const headers = {
    ...baseHeaders(fresh.accessToken),
    Prefer: 'return=representation',
  }
  let resp: Response
  if (expectedUpdatedAt === null) {
    resp = await fetchWithTimeout(
      `${SUPABASE_URL}/rest/v1/user_backups?select=updated_at`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({ user_id: fresh.userId, payload, updated_at: nowIso }),
      },
      15000,
    )
    if (resp.status === 409) return { ok: false, updatedAt: null }
  } else {
    resp = await fetchWithTimeout(
      `${SUPABASE_URL}/rest/v1/user_backups?user_id=eq.${encodeURIComponent(
        fresh.userId,
      )}&updated_at=eq.${encodeURIComponent(expectedUpdatedAt)}&select=updated_at`,
      {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ payload, updated_at: nowIso }),
      },
      15000,
    )
  }
  if (!resp.ok) throw new Error(await parseError(resp, 'Não foi possível salvar no Supabase.'))
  let rows = await resp.json()
  if ((!Array.isArray(rows) || rows.length === 0) && expectedUpdatedAt !== null) {
    // 0 linhas: ou outro aparelho gravou (conflito), ou o filtro de data não
    // casou pelo formato. Se a nuvem continua na data esperada, grava sem filtro.
    const current = await getComprasCloudUpdatedAt(fresh)
    if (current !== expectedUpdatedAt) return { ok: false, updatedAt: null }
    const retry = await fetchWithTimeout(
      `${SUPABASE_URL}/rest/v1/user_backups?user_id=eq.${encodeURIComponent(fresh.userId)}&select=updated_at`,
      { method: 'PATCH', headers, body: JSON.stringify({ payload, updated_at: nowIso }) },
      15000,
    )
    if (!retry.ok) throw new Error(await parseError(retry, 'Não foi possível salvar no Supabase.'))
    rows = await retry.json()
  }
  if (!Array.isArray(rows) || rows.length === 0) return { ok: false, updatedAt: null }
  return { ok: true, updatedAt: rows[0]?.updated_at ?? nowIso }
}

// --- IA (Gemini) pelo servidor: a chave nunca fica no navegador ---

export interface AiKeyStatus {
  hasOwnKey: boolean
  last4: string | null
}

function toAiKeyStatus(data: unknown): AiKeyStatus {
  const obj = (data ?? {}) as { has_own_key?: unknown; last4?: unknown }
  return {
    hasOwnKey: obj.has_own_key === true,
    last4: typeof obj.last4 === 'string' && obj.last4 ? obj.last4 : null,
  }
}

async function callRpc(session: AuthSession, fn: string, body: unknown, fallback: string) {
  const fresh = await refreshAccessTokenIfNeeded(session)
  const resp = await fetchWithTimeout(
    `${SUPABASE_URL}/rest/v1/rpc/${fn}`,
    {
      method: 'POST',
      headers: baseHeaders(fresh.accessToken),
      body: JSON.stringify(body ?? {}),
    },
    10000,
  )
  if (!resp.ok) throw new Error(await parseError(resp, fallback))
  return resp.json()
}

export async function getMyAiKeyStatus(session: AuthSession): Promise<AiKeyStatus> {
  return toAiKeyStatus(
    await callRpc(session, 'get_my_ai_key_status', {}, 'Erro ao consultar a chave da IA.'),
  )
}

export async function setMyGeminiKey(session: AuthSession, key: string): Promise<AiKeyStatus> {
  return toAiKeyStatus(
    await callRpc(session, 'set_my_gemini_key', { p_key: key.trim() }, 'Erro ao salvar a chave.'),
  )
}

export async function clearMyGeminiKey(session: AuthSession): Promise<AiKeyStatus> {
  return toAiKeyStatus(
    await callRpc(session, 'clear_my_gemini_key', {}, 'Erro ao remover a chave.'),
  )
}

/** Chama o Gemini pela Edge Function gemini-proxy. Devolve a resposta crua (status do Google). */
export async function callGeminiProxy(body: Record<string, unknown>): Promise<Response> {
  const stored = getStoredAuthSession()
  if (!stored) {
    throw new Error('Entre com sua conta para usar a IA.')
  }
  const fresh = await refreshAccessTokenIfNeeded(stored)
  try {
    return await fetch(`${SUPABASE_URL}/functions/v1/gemini-proxy`, {
      method: 'POST',
      headers: baseHeaders(fresh.accessToken),
      body: JSON.stringify(body),
    })
  } catch {
    throw new Error('Sem conexão com o servidor de IA no momento.')
  }
}
