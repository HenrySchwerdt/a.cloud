import type { Slide } from '@/types/api'

let counter = 0

export function freshSlideId(): string {
  counter += 1
  return `n${Date.now().toString(36)}${counter}`
}

export function nextShapeId(slide: Slide): string {
  const numbers = slide.shapes.map((shape) => shape.id).flatMap((id) => {
    const match = /^sh(\d+)$/.exec(id)
    return match?.[1] ? [Number(match[1])] : []
  })
  return `sh${Math.max(1, ...numbers) + 1}`
}
