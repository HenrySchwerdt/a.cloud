import type { EditorView } from 'prosemirror-view'
import { selectedImage } from './imageOps'

export type ImageLayout = { pos: number; left: number; top: number; width: number; height: number; widthPt: number; heightPt: number }

export function sameImageLayout(a: ImageLayout | null, b: ImageLayout | null): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

export function measureImage(view: EditorView): ImageLayout | null {
  const found = selectedImage(view.state)
  if (!found) return null
  const dom = view.nodeDOM(found.pos)
  if (!(dom instanceof HTMLElement)) return null
  const root = view.dom.getBoundingClientRect()
  const scale = view.dom.offsetWidth > 0 ? root.width / view.dom.offsetWidth : 1
  const rect = dom.getBoundingClientRect()
  return { pos: found.pos, left: (rect.left - root.left) / scale, top: (rect.top - root.top) / scale, width: rect.width / scale, height: rect.height / scale, widthPt: found.width, heightPt: found.height }
}
