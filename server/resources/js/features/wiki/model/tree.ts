import type { WikiNode } from '@/types/api'

export type Groups = ReadonlyMap<number | null, readonly WikiNode[]>

export function groupNodes(nodes: readonly WikiNode[]): Map<number | null, WikiNode[]> {
  const groups = new Map<number | null, WikiNode[]>()
  for (const node of nodes) {
    const list = groups.get(node.parentId) ?? []
    list.push(node)
    groups.set(node.parentId, list)
  }
  return groups
}

export function mergeGroups(loaded: Groups, fresh: Groups): Groups {
  return new Map([...loaded, ...fresh])
}

export function descendantOf(groups: Groups, candidate: number, ancestor: number): boolean {
  if (candidate === ancestor) return true
  return (groups.get(ancestor) ?? []).some((child) => descendantOf(groups, candidate, child.id))
}
