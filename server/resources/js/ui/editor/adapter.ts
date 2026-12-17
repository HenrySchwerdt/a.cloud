import type { ComponentType } from 'react'
import type { LucideIcon } from 'lucide-react'
import type { EngineSession } from './engine/session'
import type { EngineKind } from './engine/types'
import type { ScrollBox } from '@/ui/hooks/useScrollBox'
import type { FormatState, Queries } from './model/formatState'

export type ToolSpec = { id: string; icon: LucideIcon } | { id: 'divider' }

export type AdapterContext = {
  session: EngineSession
  readOnly: boolean
  format: FormatState
  viewport: { zoom: number; css: number; box: ScrollBox; page: number }
}

export type Zoom = { min: number; max: number; steps: readonly number[]; initial: number; phone: number }

export type EditorAdapter = {
  kind: EngineKind
  queries: Queries
  tabs: readonly string[]
  tools: readonly ToolSpec[]
  icons: Readonly<Record<string, LucideIcon>>
  zoom: Zoom
  checked: (format: FormatState, id: string) => boolean | undefined
  Canvas?: ComponentType<AdapterContext>
  Header?: ComponentType<AdapterContext>
  Rail?: ComponentType<AdapterContext>
  Panel?: ComponentType<AdapterContext & { panel: string; onClose: () => void }>
  ToolbarExtra?: ComponentType<AdapterContext>
  panelCommands: Readonly<Record<string, string>>
  context: readonly string[]
}

export const DIVIDER: ToolSpec = { id: 'divider' }
