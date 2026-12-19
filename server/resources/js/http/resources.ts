import type { DeletionPlanView, FileVersion, ShareTargets } from '@/types/api'
import { httpApi } from './client'
import { ResourceCache, useResource } from './resource'

export const versionsCache = new ResourceCache<FileVersion[]>()
export const deletionCache = new ResourceCache<DeletionPlanView>()
export const targetsCache = new ResourceCache<ShareTargets>()

export const loaders = {
  versions: (id: number) => () => httpApi.versions(id),
  deletion: (id: number) => () => httpApi.deletionPlan(id),
  targets: (q: string) => () => httpApi.shareTargets(q),
}

export function useTargetPeople(query: string): ShareTargets['people'] {
  return useResource(targetsCache, query, loaders.targets(query)).people
}
