import { Camera, Images, Loader2, Search, Sparkles, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { analyzeProductPhoto } from '../services/geminiService'
import {
  searchOpenFoodFactsBR,
  type OnlineCatalogProduct,
} from '../services/openFoodFactsService'
import {
  getCategoriesForEnvironment,
  inferCategoryFromName,
  PRODUCT_UNITS,
  type BackupItem,
  type ShoppingEnvironment,
} from '../types/compras'

interface ItemModalProps {
  isOpen: boolean
  editingItem: BackupItem | null
  environment?: ShoppingEnvironment | string | null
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
      image_uri: string | null
    },
    editingUuid?: string | null,
  ) => void
  /** Abre o fluxo de encarte (vários produtos) com esta foto. */
  onOpenAsFlyer?: (file: File) => void
}

export function ItemModal({
  isOpen,
  editingItem,
  environment = 'supermercado',
  onClose,
  onSave,
  onOpenAsFlyer,
}: ItemModalProps) {
  const availableCategories = getCategoriesForEnvironment(environment)
  const [productName, setProductName] = useState('')
  const [brand, setBrand] = useState('')
  const [category, setCategory] = useState('Mercearia')
  const [categoryTouched, setCategoryTouched] = useState(false)
  const [unit, setUnit] = useState('un')
  const [quantity, setQuantity] = useState('1')
  const [price, setPrice] = useState('')
  const [notes, setNotes] = useState('')
  const [imageUri, setImageUri] = useState<string | null>(null)
  const [error, setError] = useState('')

  const [catalogResults, setCatalogResults] = useState<OnlineCatalogProduct[]>([])
  const [searchingCatalog, setSearchingCatalog] = useState(false)
  const [analyzingPhoto, setAnalyzingPhoto] = useState(false)
  // Foto com vários produtos: oferece abrir como encarte.
  const [multiProductPhoto, setMultiProductPhoto] = useState<{ file: File; count: number } | null>(
    null,
  )
  const photoInputRef = useRef<HTMLInputElement>(null)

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
      setImageUri(editingItem.image_uri ?? null)
    } else {
      setProductName('')
      setBrand('')
      setCategory('Outros')
      setCategoryTouched(false)
      setUnit('un')
      setQuantity('1')
      setPrice('')
      setNotes('')
      setImageUri(null)
    }
    setCatalogResults([])
    setError('')
    setMultiProductPhoto(null)
  }, [isOpen, editingItem])

  if (!isOpen) return null

  function handleNameChange(val: string) {
    setProductName(val)
    if (!categoryTouched && val.trim().length >= 3) {
      setCategory(inferCategoryFromName(val, environment))
    }
  }

  async function handleSearchCatalog() {
    if (productName.trim().length < 2) return
    setSearchingCatalog(true)
    setError('')
    try {
      const hits = await searchOpenFoodFactsBR(productName)
      setCatalogResults(hits)
      if (hits.length === 0) {
        setError('Nenhum produto encontrado no catálogo online para esse termo.')
      }
    } finally {
      setSearchingCatalog(false)
    }
  }

  function handleSelectCatalogProduct(prod: OnlineCatalogProduct) {
    setProductName(prod.productName)
    setBrand(prod.brand)
    setCategory(prod.category)
    setCategoryTouched(true)
    if (prod.imageUri) setImageUri(prod.imageUri)
    setCatalogResults([])
  }

  async function handleAnalyzePhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setAnalyzingPhoto(true)
    setError('')
    setMultiProductPhoto(null)
    try {
      const res = await analyzeProductPhoto(file)
      if (res.productCount > 1 && onOpenAsFlyer) {
        setMultiProductPhoto({ file, count: res.productCount })
      }
      if (res.productName) {
        setProductName(res.productName)
        setCategory(inferCategoryFromName(res.productName, environment))
        setCategoryTouched(true)
      }
      if (res.brand) setBrand(res.brand)
      if (res.price !== null) setPrice(res.price.toFixed(2).replace('.', ','))
      if (res.notes) setNotes(res.notes)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao analisar foto com IA.')
    } finally {
      setAnalyzingPhoto(false)
      e.target.value = ''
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
        checked: editingItem?.checked ?? 0,
        image_uri: imageUri,
      },
      editingItem?.uuid,
    )
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-6 shadow-2xl dark:border dark:border-slate-800 dark:bg-card sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {editingItem ? 'Editar produto' : 'Adicionar produto à lista'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Atalho IA por foto */}
        <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-indigo-500/25 bg-indigo-500/10 px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs text-indigo-700 dark:text-indigo-300">
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>Ler produto/preço por foto com Gemini IA</span>
          </div>
          <button
            type="button"
            disabled={analyzingPhoto}
            onClick={() => photoInputRef.current?.click()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
          >
            {analyzingPhoto ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Camera className="h-3.5 w-3.5" />
            )}
            Enviar foto
          </button>
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            onChange={handleAnalyzePhoto}
            className="hidden"
          />
        </div>

        {multiProductPhoto && onOpenAsFlyer && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
            <span>
              Esta foto parece um encarte com {multiProductPhoto.count} produtos. Quer ver todos e
              escolher quais adicionar?
            </span>
            <button
              type="button"
              onClick={() => onOpenAsFlyer(multiProductPhoto.file)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400"
            >
              <Images className="h-3.5 w-3.5" />
              Abrir como encarte
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Produto
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                autoFocus
                value={productName}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="Ex: Arroz 5kg, Leite Integral, Café"
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-night dark:text-white"
              />
              <button
                type="button"
                disabled={searchingCatalog || productName.trim().length < 2}
                onClick={handleSearchCatalog}
                title="Buscar foto real e marca no catálogo"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {searchingCatalog ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                Foto real
              </button>
            </div>
          </div>

          {/* Resultados do catálogo Open Food Facts */}
          {catalogResults.length > 0 && (
            <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-night">
              <p className="px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Selecione para preencher com foto real
              </p>
              {catalogResults.map((prod) => (
                <button
                  key={prod.id}
                  type="button"
                  onClick={() => handleSelectCatalogProduct(prod)}
                  className="flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left transition hover:bg-white dark:hover:bg-slate-800"
                >
                  {prod.imageUri ? (
                    <img
                      src={prod.imageUri}
                      alt={prod.productName}
                      className="h-10 w-10 shrink-0 rounded-lg bg-white object-contain p-0.5"
                    />
                  ) : (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-[10px] text-slate-500 dark:bg-slate-800">
                      Sem foto
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                      {prod.productName}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {prod.brand || 'Marca não informada'} · {prod.category}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {imageUri && (
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-night">
              <div className="flex items-center gap-2.5">
                <img
                  src={imageUri}
                  alt="Preview"
                  className="h-11 w-11 rounded-lg bg-white object-contain p-0.5"
                />
                <span className="text-xs font-medium text-brand-700 dark:text-brand-400">
                  Imagem real vinculada ao produto
                </span>
              </div>
              <button
                type="button"
                onClick={() => setImageUri(null)}
                className="text-xs text-slate-400 hover:text-rose-500"
              >
                Remover
              </button>
            </div>
          )}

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
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-night dark:text-white"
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
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-night dark:text-white"
              >
                {availableCategories.map((c) => (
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
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-night dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Unidade
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-night dark:text-white"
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
                Preço est. (R$)
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="0,00"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-night dark:text-white"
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
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-night dark:text-white"
            />
          </div>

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
              className="rounded-xl bg-brand-700 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-800"
            >
              {editingItem ? 'Salvar' : 'Adicionar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
