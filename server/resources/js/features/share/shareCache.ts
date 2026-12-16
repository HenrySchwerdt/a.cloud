import type { ShareView } from '@/types/api'
import { sharesCache } from '@/http/resources'

export function addShare(nodeId: number, share: ShareView): void {
  sharesCache.update(String(nodeId), (list) => [...list.filter((item) => item.id !== share.id), share])
}

export function replaceShare(nodeId: number, share: ShareView): void {
  sharesCache.update(String(nodeId), (list) => list.map((item) => (item.id === share.id ? share : item)))
}

export function removeShare(nodeId: number, shareId: number): void {
  sharesCache.update(String(nodeId), (list) => list.filter((item) => item.id !== shareId))
}
