import { X } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  getEnvironmentMeta,
  normalizeEnvironment,
  SHOPPING_ENVIRONMENTS,
  type BackupSession,
  type ShoppingEnvironment,
} from '../types/compras'

interface NewListModalProps {
  isOpen: boolean
  editingSession?: BackupSession | null
  onClose: () => void
  onCreate: (
    listName: string,
    storeName: string,
    environment: ShoppingEnvironment,
  ) => void
  onEdit?: (
    sessionId: number,
    listName: string,
    storeName: string,
    environment: ShoppingEnvironment,
  ) => void
}

export function NewListModal({
  isOpen,
  editingSession = null,
  onClose,
  onCreate,
  onEdit,
}: NewListModalProps) {
  const [listName, setListName] = useState('')
  const [storeName, setStoreName] = useState('')
  const [environment, setEnvironment] =
    useState<ShoppingEnvironment>('supermercado')

  useEffect(() => {
    if (!isOpen) return
    if (editingSession) {
      setListName(editingSession.list_name || '')
      setStoreName(editingSession.store_name || '')
      setEnvironment(normalizeEnvironment(editingSession.environment))
    } else {
      setListName('')
      setStoreName('')
      setEnvironment('supermercado')
    }
  }, [isOpen, editingSession])

  if (!isOpen) return null

  const envMeta = getEnvironmentMeta(environment)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!listName.trim()) return
    const finalStore = storeName.trim() || envMeta.defaultStoreName
    if (editingSession && onEdit) {
      onEdit(editingSession.id, listName.trim(), finalStore, environment)
    } else {
      onCreate(listName.trim(), finalStore, environment)
    }
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-2xl bg-white p-6 shadow-2xl dark:border dark:border-slate-800 dark:bg-card sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {editingSession ? 'Editar lista' : 'Nova lista de compras'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Nome da lista
            </label>
            <input
              type="text"
              autoFocus
              required
              value={listName}
              onChange={(e) => setListName(e.target.value)}
              placeholder="Ex: Compra do mês, Material Escolar, Fazenda"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-night dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Ambiente de compra
            </label>
            <div className="grid grid-cols-3 gap-2">
              {SHOPPING_ENVIRONMENTS.map((env) => {
                const active = environment === env.id
                return (
                  <button
                    key={env.id}
                    type="button"
                    onClick={() => setEnvironment(env.id)}
                    className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                      active
                        ? 'border-brand-600 bg-brand-50 text-brand-800 dark:border-brand-500 dark:bg-brand-950/50 dark:text-brand-200'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-night dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {env.shortLabel}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              {envMeta.label} / Loja (opcional)
            </label>
            <input
              type="text"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              placeholder={`Ex: Nome da ${envMeta.placeSingular}`}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-night dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-brand-700 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-800"
            >
              {editingSession ? 'Salvar alterações' : 'Criar lista'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
