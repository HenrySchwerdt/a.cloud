import { PHOTO_SIZE, cropSource, type CropView } from './crop'

export type Picked = { file: File; url: string; width: number; height: number }

const TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']

function readUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('unreadable')))
    reader.onerror = () => reject(new Error('unreadable'))
    reader.readAsDataURL(blob)
  })
}

export function isPhotoFile(file: File): boolean {
  return TYPES.includes(file.type)
}

export async function pickPhoto(file: File): Promise<Picked> {
  const [url, bitmap] = await Promise.all([readUrl(file), createImageBitmap(file)])
  const picked = { file, url, width: bitmap.width, height: bitmap.height }
  bitmap.close()
  return picked
}

export async function renderCrop(picked: Picked, view: Omit<CropView, 'width' | 'height'>): Promise<string> {
  const bitmap = await createImageBitmap(picked.file)
  const { sx, sy, size } = cropSource({ ...view, width: bitmap.width, height: bitmap.height })
  const canvas = new OffscreenCanvas(PHOTO_SIZE, PHOTO_SIZE)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('no canvas')
  context.drawImage(bitmap, sx, sy, size, size, 0, 0, PHOTO_SIZE, PHOTO_SIZE)
  bitmap.close()
  return readUrl(await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.9 }))
}
