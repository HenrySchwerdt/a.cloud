import { useSessionWindow } from '@/ui/hooks/useSessionWindow'
import type { EngineSession } from '@/ui/editor/engine/session'
import type { GridView } from './types'

export function isGridView(value: unknown): value is GridView {
  return typeof value === 'object' && value !== null && 'active' in value && 'sheets' in value && 'revision' in value
}

export function useGridView<E>(session: EngineSession, query: object, empty: E, keepStale = false): GridView | E {
  return useSessionWindow(session, query, isGridView, empty, keepStale)
}
