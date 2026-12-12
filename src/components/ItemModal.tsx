import { X } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  inferCategoryFromName,
  PRODUCT_CATEGORIES,
  PRODUCT_UNITS,
  type BackupItem,
} from '../types/compras'

interface ItemModalProps {
  isOpen: boolean
  editingItem: BackupItem | null
  onClose: () => void
  onSave: (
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
  ) => void
}

export function ItemModal({ isOpen, editingItem, onClose, onSave }: ItemModalProps) {
  const [productName, setProductName] = useState('')
  const [brand, setBrand] = useState('')
  const [category, setCategory] = useState('Mercearia')
  const [categoryTouched, setCategoryTouched] = useState(false)
  const [unit, setUnit] = useState('un')
  const [quantity, setQuantity] = useState('1')
  const [price, setPrice] = useState('')
  const [notes, setNotes] = useState('')
  const [checked, setChecked] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isOpen) return
    if (editingItem) {
      setProductName(editingItem.product_name)
      setBrand(editingItem.brand || '')
      setCategory(editingItem.category || 'Outros')
      setCategoryTouched(true)
      setUnit(editingItem.unit || 'un')
      setQuantity(String(editingItem.quantity || 1))
      setPrice(editingItem.price > 0 ? editingItem.price.toFixed(2).replace('.', ',') : '')
      setNotes(editingItem.notes || '')
      setChecked(Boolean(editingItem.checked))
    } else {
      setProductName('')
      setBrand('')
      setCategory('Outros')
      setCategoryTouched(false)
      setUnit('un')
      setQuantity('1')
      setPrice('')
      setNotes('')
      setChecked(false)
    }
    setError('')
  }, [isOpen, editingItem])

  if (!isOpen) return null

  function handleNameChange(val: string) {
    setProductName(val)
    if (!categoryTouched && val.trim().length >= 3) {
      setCategory(inferCategoryFromName(val))
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!productName.trim()) {
      setError('Informe o nome do produto.')
      return
    }
    const parsedQty = Number(quantity.replace(',', '.')) || 1
    const parsedPrice = price.trim()
      ? Number(price.replace(/\./g, '').replace(',', '.')) || 0
      : 0

    onSave(
      {
        product_name: productName.trim(),
        brand: brand.trim(),
        category,
        unit,
        quantity: Math.max(parsedQty, 0.01),
        price: Math.max(Math.round(parsedPrice * 100) / 100, 0),
        notes: notes.trim(),
        checked: checked ? 1 : 0,
      },
      editingItem?.uuid,
    )
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-2xl bg-white p-6 shadow-2xl dark:border dark:border-slate-800 dark:bg-[#0d1424] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {editingItem ? 'Editar produto' : 'Adicionar produto'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Produto
            </label>
            <input
              type="text"
              autoFocus
              value={productName}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="Ex: Arroz 5kg, Leite Integral, Café"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#070c18] dark:text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Marca (opcional)
              </label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Ex: Tio João"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#070c18] dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Categoria
              </label>
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value)
                  setCategoryTouched(true)
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#070c18] dark:text-white"
              >
                {PRODUCT_CATEGORIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Qtd
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#070c18] dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Unidade
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#070c18] dark:text-white"
              >
                {PRODUCT_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Preço (R$)
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="0,00"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#070c18] dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Observação (opcional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Sem lactose, pacote grande"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#070c18] dark:text-white"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-emerald-600"
            />
            Já está no carrinho (marcado)
          </label>

          {error && <p className="text-xs font-medium text-rose-500">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
            >
              {editingItem ? 'Salvar' : 'Adicionar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
