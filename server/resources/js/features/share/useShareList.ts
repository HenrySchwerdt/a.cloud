import { useState } from 'react'
import type { ShareView } from '@/types/api'
import { httpApi } from '@/http/client'
import { useLoadOnChange } from '@/ui/hooks/useLoadOnChange'

export type ShareList = {
  shares: readonly ShareView[]
  loaded: boolean
  add: (share: ShareView) => void
  replace: (share: ShareView) => void
  remove: (shareId: number) => void
}

export function useShareList(nodeId: number): ShareList {
  const [state, setState] = useState<{ nodeId: number; shares: readonly ShareView[] } | null>(null)
  useLoadOnChange(String(nodeId), () => void httpApi.shares(nodeId).then((shares) => setState({ nodeId, shares }), () => setState({ nodeId, shares: [] })))
  const shares = state?.nodeId === nodeId ? state.shares : []
  const change = (update: (list: readonly ShareView[]) => readonly ShareView[]) => setState((current) => ({ nodeId, shares: update(current?.nodeId === nodeId ? current.shares : []) }))
  return {
    shares,
    loaded: state?.nodeId === nodeId,
    add: (share) => change((list) => [...list.filter((item) => item.id !== share.id), share]),
    replace: (share) => change((list) => list.map((item) => (item.id === share.id ? share : item))),
    remove: (shareId) => change((list) => list.filter((item) => item.id !== shareId)),
  }
}
