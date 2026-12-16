import {
  Send,
  Settings,
  Shield,
  Sparkles,
  User,
} from 'lucide-react'

interface SystemHubViewProps {
  isAdmin: boolean
  pendingUsersCount: number
  hasGeminiKey: boolean
  onOpenAiSettings: () => void
  onOpenAdminUsers: () => void
  onOpenInvite: () => void
  onOpenProfile: () => void
}

export function SystemHubView({
  isAdmin,
  pendingUsersCount,
  hasGeminiKey,
  onOpenAiSettings,
  onOpenAdminUsers,
  onOpenInvite,
  onOpenProfile,
}: SystemHubViewProps) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-indigo-500/20 dark:bg-card sm:p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm shadow-indigo-500/35">
            <Settings className="h-4.5 w-4.5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Sistema & Conta</h2>
            <p className="text-xs text-slate-500 dark:text-slate-300/80">
              Acesse rapidamente suas preferências, controle de acessos e inteligência artificial
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={onOpenProfile}
            className="view-glass-tile flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left transition hover:-translate-y-0.5 hover:border-indigo-400 dark:border-indigo-400/20"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500 dark:text-emerald-400">
              <User className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 dark:text-white">Meu Perfil</p>
              <p className="text-xs text-slate-500 dark:text-slate-300/80">
                Nome, foto de avatar e dados da sua conta
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenAiSettings}
            className="view-glass-tile flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left transition hover:-translate-y-0.5 hover:border-indigo-400 dark:border-indigo-400/20"
          >
            <div className="flex items-center gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-500 dark:text-indigo-300">
                <Sparkles className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-white">Configurações de IA</p>
                <p className="text-xs text-slate-500 dark:text-slate-300/80">
                  Chave Gemini compartilhada ou chave própria opcional
                </p>
              </div>
            </div>
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                hasGeminiKey ? 'bg-emerald-500' : 'bg-amber-400'
              }`}
              title={hasGeminiKey ? 'IA ativa' : 'IA aguardando login'}
            />
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdminUsers}
              className="view-glass-tile flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left transition hover:-translate-y-0.5 hover:border-indigo-400 dark:border-indigo-400/20"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-500/15 text-teal-500 dark:text-teal-300">
                  <Shield className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">Usuários & Acessos (Admin)</p>
                  <p className="text-xs text-slate-500 dark:text-slate-300/80">
                    Aprovar, bloquear, criar contas e alterar senhas
                  </p>
                </div>
              </div>
              {pendingUsersCount > 0 && (
                <span className="shrink-0 rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-bold text-white">
                  {pendingUsersCount}
                </span>
              )}
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenInvite}
              className="view-glass-tile flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left transition hover:-translate-y-0.5 hover:border-indigo-400 dark:border-indigo-400/20"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-500 dark:text-sky-300">
                <Send className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-white">Convidar / enviar app</p>
                <p className="text-xs text-slate-500 dark:text-slate-300/80">
                  Enviar link por WhatsApp, E-mail ou QR Code
                </p>
              </div>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
