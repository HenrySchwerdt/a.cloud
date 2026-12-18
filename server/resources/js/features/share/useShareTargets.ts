import type { ShareTargets } from '@/types/api'
import { httpApi } from '@/http/client'
import { useAsyncResult } from '@/ui/hooks/useAsyncResult'

const none: ShareTargets = { people: [], groups: [] }

export function useShareTargets(query: string): ShareTargets {
  return useAsyncResult(query === '' ? null : query, (q, signal) => httpApi.shareTargets(q, signal), none, 0)
}
