// Recorta os produtos de um encarte usando as caixas [ymin, xmin, ymax, xmax]
// (0..1000) devolvidas pela IA. Cada recorte vira um JPEG pequeno (máx. 256 px)
// para não inflar o backup na nuvem.
const THUMB_MAX_SIDE = 256
const THUMB_QUALITY = 0.8
const PADDING = 0.04

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Não foi possível abrir a imagem do encarte.'))
    img.src = src
  })
}

export async function cropProductsFromFlyer(
  imageDataUrl: string,
  boxes: ([number, number, number, number] | null)[],
): Promise<(string | null)[]> {
  if (boxes.length === 0) return []
  let img: HTMLImageElement
  try {
    img = await loadImage(imageDataUrl)
  } catch {
    return boxes.map(() => null)
  }
  const imgW = img.naturalWidth
  const imgH = img.naturalHeight
  if (!imgW || !imgH) return boxes.map(() => null)

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) return boxes.map(() => null)

  return boxes.map((box) => {
    if (!box) return null
    const [ymin, xmin, ymax, xmax] = box
    const rawW = ((xmax - xmin) / 1000) * imgW
    const rawH = ((ymax - ymin) / 1000) * imgH
    const padX = rawW * PADDING
    const padY = rawH * PADDING
    const sx = Math.max(0, Math.floor((xmin / 1000) * imgW - padX))
    const sy = Math.max(0, Math.floor((ymin / 1000) * imgH - padY))
    const ex = Math.min(imgW, Math.ceil((xmax / 1000) * imgW + padX))
    const ey = Math.min(imgH, Math.ceil((ymax / 1000) * imgH + padY))
    const sw = ex - sx
    const sh = ey - sy
    if (sw < 8 || sh < 8) return null

    const scale = Math.min(1, THUMB_MAX_SIDE / Math.max(sw, sh))
    canvas.width = Math.max(1, Math.round(sw * scale))
    canvas.height = Math.max(1, Math.round(sh * scale))
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height)
    try {
      return canvas.toDataURL('image/jpeg', THUMB_QUALITY)
    } catch {
      return null
    }
  })
}
