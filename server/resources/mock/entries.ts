import { nodeSize, type Node, type Share, type Store, type User } from './store.ts'

export type ApiEntry = {
  id: number
  name: string
  isDir: boolean
  size: number
  mime: string
  etag: string
  modifiedAt: number
  createdAt: number
  trashedAt: number | null
  owner: { id: number; username: string; displayName: string }
  modifiedBy: { id: number; username: string; displayName: string } | null
  canEdit: boolean
  canDelete: boolean
  canShare: boolean
  isMount: boolean
  isStarred: boolean
  isShared: boolean
  hasThumbnail: boolean
  place: { kind: 'root' | 'folder' | 'team' | 'shared'; id: number | null; name: string } | null
}

export function personOf(store: Store, id: number) {
  const user = store.users.find((candidate) => candidate.id === id) ?? store.users[0]
  return { id: user?.id ?? 0, username: user?.username ?? '', displayName: user?.displayName ?? '' }
}

export function ancestors(store: Store, node: Node): Node[] {
  const chain: Node[] = []
  for (let current: Node | undefined = node; current; current = current.parentId === null ? undefined : store.nodes.get(current.parentId)) chain.unshift(current)
  return chain
}

function sharesFor(store: Store, user: User): Share[] {
  const groups = store.groups.filter((group) => group.members.has(user.id)).map((group) => group.id)
  return store.shares.filter((share) => (share.kind === 'user' && share.targetId === user.id) || (share.kind === 'group' && share.targetId !== null && groups.includes(share.targetId)))
}

export function roleOf(store: Store, user: User, node: Node): 'owner' | 'editor' | 'viewer' | null {
  if (node.ownerId === user.id) return 'owner'
  const granted = sharesFor(store, user)
  const chain = ancestors(store, node)
  const match = granted.filter((share) => chain.some((candidate) => candidate.id === share.nodeId))
  if (match.length === 0) return null
  return match.some((share) => share.role === 'editor') ? 'editor' : 'viewer'
}

export function toEntry(store: Store, user: User | null, node: Node): ApiEntry {
  const role = user ? roleOf(store, user, node) : 'viewer'
  const isImage = node.mime.startsWith('image/')
  return {
    id: node.id,
    name: node.name,
    isDir: node.isDir,
    size: nodeSize(node),
    mime: node.mime,
    etag: `${node.id}-${node.modifiedAt}`,
    modifiedAt: node.modifiedAt,
    createdAt: node.createdAt,
    trashedAt: node.trashedAt,
    owner: personOf(store, node.ownerId),
    modifiedBy: null,
    canEdit: role === 'owner' || role === 'editor',
    canDelete: role === 'owner' || role === 'editor',
    canShare: role === 'owner',
    isMount: false,
    isStarred: user ? node.starredBy.has(user.id) : false,
    isShared: store.shares.some((share) => share.nodeId === node.id),
    hasThumbnail: isImage,
    place: placeOf(store, node),
  }
}

export function rootOf(store: Store, user: User): Node {
  const existing = [...store.nodes.values()].find((node) => node.parentId === null && node.ownerId === user.id && node.isDir && node.name === 'My files')
  if (existing) return existing
  const first = store.nodes.get(1)
  if (user.id === 1 && first) {
    first.name = 'My files'
    return first
  }
  const id = store.nextId++
  const created: Node = { id, parentId: null, name: 'My files', isDir: true, mime: 'inode/directory', ownerId: user.id, createdAt: 0, modifiedAt: 0, trashedAt: null, starredBy: new Set(), body: null, generated: false, versions: [] }
  store.nodes.set(id, created)
  return created
}

export function folderView(store: Store, user: User | null, folder: Node, stopAt: number | null) {
  const chain = ancestors(store, folder)
  const start = stopAt === null ? (user ? chain.findIndex((node) => roleOf(store, user, node) !== null) : 0) : chain.findIndex((node) => node.id === stopAt)
  const crumbs = chain.slice(Math.max(0, start)).map((node) => ({ id: node.id, name: node.name }))
  const entries = [...store.nodes.values()].filter((node) => node.parentId === folder.id && node.trashedAt === null).map((node) => toEntry(store, user, node))
  return { folder: toEntry(store, user, folder), crumbs, entries, total: entries.length, folders: entries.filter((entry) => entry.isDir).length, next: null }
}

export function visibleTo(store: Store, user: User): Node[] {
  return [...store.nodes.values()].filter((node) => node.trashedAt === null && node.parentId !== null && roleOf(store, user, node) !== null)
}

function placeOf(store: Store, node: Node): ApiEntry['place'] {
  const parent = node.parentId === null ? undefined : store.nodes.get(node.parentId)
  if (!parent) return null
  if (parent.parentId === null) return { kind: 'root', id: null, name: 'Meine Dateien' }
  return { kind: 'folder', id: parent.id, name: parent.name }
}
