import { single } from './selection'
import { calcMessages, tabsChange } from './sheetOps'
import type { SheetStore } from './SheetStore'
import type { TabSnapshot } from './state'

function syncCalc(store: SheetStore, before: TabSnapshot, next: TabSnapshot) {
  if (!store.hasCalc()) return
  const messages = calcMessages(before, next)
  if (messages) messages.forEach((message) => store.sendCalc(message))
  else store.restartCalc()
}

export function installTabs(store: SheetStore, before: TabSnapshot, next: TabSnapshot) {
  const change = tabsChange(before, next)
  const computed = new Map(store.state.computed)
  for (const id of computed.keys()) if (!next.data.has(id)) computed.delete(id)
  for (const patch of change.sheets) if (patch.cells && Object.keys(patch.cells).length) computed.delete(patch.id)
  const moved = next.activeId !== store.state.activeId
  store.definedNames = next.definedNames
  store.set({ sheets: next.sheets, data: next.data, activeId: next.activeId, computed, edit: null, marching: null, ...(moved ? { selection: single({ row: 0, col: 0 }), scroll: { x: 0, y: 0 } } : {}) })
  syncCalc(store, before, next)
  store.emitPatch(change)
}
