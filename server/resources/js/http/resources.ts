import type { DeletionPlanView, FileEntry, FileList, FileVersion, FolderView, ShareTargets, ShareView } from '@/types/api'
import { httpApi } from './client'
import { ResourceCache, useResource } from './resource'

export const entryCache = new ResourceCache<FileEntry>()
export const versionsCache = new ResourceCache<FileVersion[]>()
export const sharesCache = new ResourceCache<ShareView[]>()
export const childrenCache = new ResourceCache<FolderView>()
export const suggestCache = new ResourceCache<FileList>()
export const deletionCache = new ResourceCache<DeletionPlanView>()
export const targetsCache = new ResourceCache<ShareTargets>()

export const loaders = {
  versions: (id: number) => () => httpApi.versions(id),
  shares: (id: number) => () => httpApi.shares(id),
  children: (id: number) => () => httpApi.children(id),
  suggest: (q: string) => () => httpApi.suggest(q),
  deletion: (id: number) => () => httpApi.deletionPlan(id),
  targets: (q: string) => () => httpApi.shareTargets(q),
}

export function useTargetPeople(query: string): ShareTargets['people'] {
  return useResource(targetsCache, query, loaders.targets(query)).people
}
