import { usePage } from '@inertiajs/react'
import type { AccessContextView, TargetAccessState, TargetAccessView, ZoneSummary } from '@/types/api'

export type AccessResult = {
  state: TargetAccessState
  allowed: boolean
  locked: boolean
  hidden: boolean
  requiredZone: string | null
  zoneLabel: string | null
  currentZone: ZoneSummary | null
}

const OPEN: TargetAccessView = { state: 'allowed', requiredZone: null, zoneLabel: null }

export function accessStateFor(
  access: AccessContextView | undefined,
  target: string,
  kind: 'app' | 'plugin' = 'app',
): AccessResult {
  const table = kind === 'plugin' ? access?.plugins : access?.apps
  const entry = table?.[target] ?? OPEN
  return {
    state: entry.state,
    allowed: entry.state === 'allowed',
    locked: entry.state === 'locked',
    hidden: entry.state === 'hidden',
    requiredZone: entry.requiredZone,
    zoneLabel: entry.zoneLabel,
    currentZone: access?.zone ?? null,
  }
}

export function useAccess(target: string, kind: 'app' | 'plugin' = 'app'): AccessResult {
  try {
    const access = usePage().props.access
    return accessStateFor(access, target, kind)
  } catch {
    return accessStateFor(undefined, target, kind)
  }
}
