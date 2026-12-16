export const MAX_IMAGE_BYTES = 10 * 1024 * 1024
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp']

export type PickedImage = { src: string; width: number; height: number; alt: string }

export type PickResult = { ok: true; image: PickedImage } | { ok: false; reason: 'type' | 'size' | 'unreadable' }

function readDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('unreadable')))
    reader.onerror = () => reject(new Error('unreadable'))
    reader.readAsDataURL(file)
  })
}

function measure(src: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight })
    image.onerror = () => reject(new Error('unreadable'))
    image.src = src
  })
}

export function fitPoints(width: number, height: number, maxWidthPt: number): { width: number; height: number } {
  const natural = { width: width * 0.75, height: height * 0.75 }
  if (natural.width <= maxWidthPt) return natural
  const scale = maxWidthPt / natural.width
  return { width: maxWidthPt, height: natural.height * scale }
}

export async function pickImage(file: File, maxWidthPt: number, maxBytes: number = MAX_IMAGE_BYTES): Promise<PickResult> {
  if (!IMAGE_TYPES.includes(file.type)) return { ok: false, reason: 'type' }
  if (file.size > maxBytes) return { ok: false, reason: 'size' }
  try {
    const src = await readDataUrl(file)
    const size = await measure(src)
    const fitted = fitPoints(size.width, size.height, maxWidthPt)
    return { ok: true, image: { src, width: Math.round(fitted.width * 10) / 10, height: Math.round(fitted.height * 10) / 10, alt: file.name } }
  } catch {
    return { ok: false, reason: 'unreadable' }
  }
}
