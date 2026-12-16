import type { FileEntry } from '@/types/api'

let counter = 1

export function entryOf(overrides: Partial<FileEntry> = {}): FileEntry {
  const id = overrides.id ?? counter++
  return {
    id,
    name: `file-${id}.txt`,
    isDir: false,
    size: 1024,
    mime: 'text/plain',
    etag: `e${id}`,
    modifiedAt: 1_700_000_000,
    createdAt: 1_700_000_000,
    trashedAt: null,
    owner: { id: 1, username: 'anna', displayName: 'Anna Weber' },
    modifiedBy: null,
    canEdit: true,
    canDelete: true,
    canShare: true,
    isMount: false,
    isStarred: false,
    isShared: false,
    hasThumbnail: false,
    place: null,
    ...overrides,
  }
}
