import { useReducer, useState } from 'react'
import Box from '@mui/material/Box'
import List from '@mui/material/List'
import { Skeleton } from '@/ui/Skeleton'
import { beginEntryDrag, draggedIds, endEntryDrag } from '@/ui/hooks/dnd'
import type { WikiNode, WikiSpaceView } from '@/types/api'
import { send, wikiApi } from '../data/api'
import { descendantOf, groupNodes, mergeGroups, type Groups } from '../model/tree'
import { TreeRow, type TreeContext, type Zone } from './TreeRow'

type Props = { space: WikiSpaceView; initial: readonly WikiNode[]; crumbs: readonly WikiNode[]; currentId: number | null; writable: boolean; onAdd: (parent: WikiNode | null) => void }

type State = { loaded: Groups; opened: ReadonlySet<number>; closed: ReadonlySet<number> }
type Action = { kind: 'loaded'; id: number; nodes: WikiNode[] } | { kind: 'reset' } | { kind: 'open'; id: number } | { kind: 'close'; id: number }

const START: State = { loaded: new Map(), opened: new Set<number>(), closed: new Set<number>() }

function without(set: ReadonlySet<number>, id: number): Set<number> {
  return new Set([...set].filter((entry) => entry !== id))
}

function reduce(state: State, action: Action): State {
  switch (action.kind) {
    case 'loaded':
      return { ...state, loaded: new Map(state.loaded).set(action.id, action.nodes) }
    case 'reset':
      return { ...state, loaded: new Map() }
    case 'open':
      return { ...state, opened: without(state.opened, action.id).add(action.id), closed: without(state.closed, action.id) }
    case 'close':
      return { ...state, opened: without(state.opened, action.id), closed: without(state.closed, action.id).add(action.id) }
  }
}

function placement(groups: Groups, target: WikiNode, zone: Zone): { parentId: number | null; beforeId: number | null } {
  if (zone === 'inside') return { parentId: target.id, beforeId: null }
  if (zone === 'before') return { parentId: target.parentId, beforeId: target.id }
  const siblings = groups.get(target.parentId) ?? []
  const next = siblings[siblings.findIndex((sibling) => sibling.id === target.id) + 1]
  return { parentId: target.parentId, beforeId: next?.id ?? null }
}

export function SpaceTree({ space, initial, crumbs, currentId, writable, onAdd }: Props) {
  const [state, dispatch] = useReducer(reduce, START)
  const [hover, setHover] = useState<TreeContext['hover']>(null)
  const groups = mergeGroups(state.loaded, groupNodes(initial))
  const forced = [...crumbs.map((node) => node.id), ...(currentId === null ? [] : [currentId])]
  const shown = new Set([...state.opened, ...forced].filter((id) => !state.closed.has(id)))
  const drop = (target: WikiNode, zone: Zone) => {
    const id = draggedIds()[0]
    endEntryDrag()
    setHover(null)
    if (id === undefined || id === target.id || descendantOf(groups, target.id, id)) return
    const where = placement(groups, target, zone)
    if (where.parentId !== null) dispatch({ kind: 'open', id: where.parentId })
    send('post', `/wiki/pages/${id}/move`, { spaceId: space.id, ...where }, { onSuccess: () => dispatch({ kind: 'reset' }) })
  }
  const ctx: TreeContext = {
    groups,
    shown,
    currentId,
    writable,
    hover,
    toggle: (id) => dispatch({ kind: shown.has(id) ? 'close' : 'open', id }),
    load: (id) => void wikiApi.children(space.id, id).then((nodes) => dispatch({ kind: 'loaded', id, nodes })),
    add: onAdd,
    hoverOn: setHover,
    drop,
    dragStart: (event, node) => beginEntryDrag(event, [node.id], node.title),
  }
  return (
    <List disablePadding dense aria-label={space.name} onDragEnd={() => setHover(null)} sx={{ pb: 1 }}>
      {(groups.get(null) ?? []).map((node) => (
        <TreeRow key={node.id} node={node} depth={0} ctx={ctx} />
      ))}
    </List>
  )
}

export function TreeSkeleton() {
  return (
    <Box sx={{ display: 'grid', gap: 1, p: 2 }}>
      <Skeleton height={20} />
      <Skeleton height={20} width="80%" />
      <Skeleton height={20} width="65%" />
    </Box>
  )
}
