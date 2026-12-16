import {
  Send,
  Settings,
  Shield,
  User,
  X,
} from 'lucide-react'

interface SystemHubModalProps {
  isOpen: boolean
  isAdmin: boolean
  pendingUsersCount: number
  hasGeminiKey: boolean
  onClose: () => void
  onOpenAiSettings: () => void
  onOpenAdminUsers: () => void
  onOpenInvite: () => void
  onOpenProfile: () => void
}

export function SystemHubModal({
  isOpen,
  isAdmin,
  pendingUsersCount,
  hasGeminiKey,
  onClose,
  onOpenAiSettings,
  onOpenAdminUsers,
  onOpenInvite,
  onOpenProfile,
}: SystemHubModalProps) {
  if (!isOpen) return null

  const runAndClose = (fn: () => void) => () => {
    onClose()
    fn()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-6 shadow-2xl dark:border dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <Settings className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Configurações & Dados
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tudo organizado em um só lugar
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5">
          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Sistema & Conta
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={runAndClose(onOpenProfile)}
                className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-700 transition hover:border-brand-400 hover:bg-white dark:border-slate-800 dark:bg-[#090f1d] dark:text-slate-200 dark:hover:border-brand-500/50 dark:hover:bg-[#131f38]"
              >
                <User className="h-4 w-4 text-brand-500" />
                Meu Perfil
              </button>

              <button
                type="button"
                onClick={runAndClose(onOpenAiSettings)}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-700 transition hover:border-indigo-400 hover:bg-white dark:border-slate-800 dark:bg-[#090f1d] dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:bg-[#131f38]"
              >
                <span className="flex items-center gap-2.5">
                  <Settings className="h-4 w-4 text-indigo-400" />
                  Configurações (IA)
                </span>
                <span
                  className={`h-2 w-2 rounded-full ${
                    hasGeminiKey ? 'bg-emerald-500' : 'bg-amber-400'
                  }`}
                />
              </button>

              {isAdmin && (
                <button
                  type="button"
                  onClick={runAndClose(onOpenAdminUsers)}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-700 transition hover:border-teal-400 hover:bg-white dark:border-slate-800 dark:bg-[#090f1d] dark:text-slate-200 dark:hover:border-teal-500/50 dark:hover:bg-[#131f38]"
                >
                  <span className="flex items-center gap-2.5">
                    <Shield className="h-4 w-4 text-teal-500" />
                    Usuários (Admin)
                  </span>
                  {pendingUsersCount > 0 && (
                    <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white">
                      {pendingUsersCount}
                    </span>
                  )}
                </button>
              )}

              {isAdmin && (
                <button
                  type="button"
                  onClick={runAndClose(onOpenInvite)}
                  className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-700 transition hover:border-emerald-400 hover:bg-white dark:border-slate-800 dark:bg-[#090f1d] dark:text-slate-200 dark:hover:border-emerald-500/50 dark:hover:bg-[#131f38]"
                >
                  <Send className="h-4 w-4 text-emerald-500" />
                  Convidar / enviar app
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
