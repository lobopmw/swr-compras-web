import {
  Apple,
  Beef,
  Croissant,
  Droplets,
  Heart,
  Milk,
  Package,
  Sparkles,
  Tag,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { lookupRealProductImage } from '../services/openFoodFactsService'
import { getCategoryColor } from '../types/compras'

interface ProductAvatarProps {
  productName: string
  brand?: string
  category?: string
  imageUri?: string | null
  size?: 'sm' | 'md' | 'lg'
}

function CategoryGlyph({ category, className }: { category?: string; className?: string }) {
  switch (category) {
    case 'Hortifrúti':
      return <Apple className={className} />
    case 'Açougue e Frios':
      return <Beef className={className} />
    case 'Laticínios':
      return <Milk className={className} />
    case 'Padaria':
      return <Croissant className={className} />
    case 'Bebidas':
      return <Droplets className={className} />
    case 'Limpeza':
      return <Sparkles className={className} />
    case 'Higiene':
      return <Heart className={className} />
    case 'Mercearia':
      return <Package className={className} />
    default:
      return <Tag className={className} />
  }
}

// Imagens que dá para mostrar direto: links da web e recortes salvos como data URL
// (ex.: produtos recortados do encarte).
function isDisplayableUri(uri?: string | null): uri is string {
  return Boolean(uri && (/^https?:\/\//i.test(uri) || /^data:image\//i.test(uri)))
}

export function ProductAvatar({
  productName,
  brand,
  category,
  imageUri,
  size = 'md',
}: ProductAvatarProps) {
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(
    isDisplayableUri(imageUri) ? imageUri : null,
  )
  const [imgFailed, setImgFailed] = useState(false)

  useEffect(() => {
    setImgFailed(false)
    if (isDisplayableUri(imageUri)) {
      setResolvedUrl(imageUri)
      return
    }
    setResolvedUrl(null)
    let cancelled = false
    lookupRealProductImage(productName, brand).then((url) => {
      if (!cancelled && url) setResolvedUrl(url)
    })
    return () => {
      cancelled = true
    }
  }, [productName, brand, imageUri])

  const dims =
    size === 'sm'
      ? 'h-11 w-11 rounded-xl'
      : size === 'lg'
        ? 'h-20 w-20 rounded-2xl'
        : 'h-11 w-11 rounded-xl sm:h-14 sm:w-14 sm:rounded-2xl'

  const iconSize = size === 'sm' ? 'h-5 w-5' : size === 'lg' ? 'h-8 w-8' : 'h-6 w-6'
  const color = getCategoryColor(category)

  if (resolvedUrl && !imgFailed) {
    return (
      <div
        className={`relative shrink-0 overflow-hidden border border-slate-200/80 bg-white shadow-xs dark:border-slate-700/70 ${dims}`}
      >
        <img
          src={resolvedUrl}
          alt={productName}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-contain p-1"
        />
      </div>
    )
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center text-white shadow-xs ${dims}`}
      style={{
        background: `linear-gradient(135deg, ${color}dd, ${color}88)`,
      }}
    >
      <CategoryGlyph category={category} className={iconSize} />
    </div>
  )
}
