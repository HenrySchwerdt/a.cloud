import type { SheetStore } from '../engine/SheetStore'
import { useSheet } from './useSheet'

export function Notice({ store }: { store: SheetStore }) {
  const notice = useSheet(store, (state) => state.notice)
  if (!notice) return null
  return <div role="alert" className="absolute bottom-12 left-1/2 z-5 -translate-x-1/2 rounded-lg border border-border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md">{notice}</div>
}
