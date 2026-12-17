import type { MenuEntry } from '@/ui/Menu'
import { ColorPicker } from '@/ui/kit'
import type { Translator } from '@/i18n'
import { canRemove, hideSheet, moveSheetBy, setTabColor, showSheet } from '../engine/sheetOps'
import type { SheetStore } from '../engine/SheetStore'
import type { SheetMeta } from '../engine/state'
import { ArrowLeftIcon, ArrowRightIcon, CopyIcon, EyeIcon, EyeOffIcon, PaletteIcon, PencilIcon, Trash2Icon } from 'lucide-react'

export type TabActions = { rename: (id: string) => void; remove: (id: string) => void; duplicate: (id: string) => void }

export function tabEntries(store: SheetStore, sheets: readonly SheetMeta[], sheet: SheetMeta, t: Translator, actions: TabActions): MenuEntry[] {
  const visible = sheets.filter((other) => other.state === 'visible')
  const position = visible.findIndex((other) => other.id === sheet.id)
  const hidden = sheets.filter((other) => other.state !== 'visible')
  const color: MenuEntry = {
    id: 'color', label: t('sheets.tab.color'), icon: PaletteIcon,
    submenu: [{
      kind: 'node', id: 'picker',
      node: <ColorPicker value={sheet.tabColor ?? null} resetLabel={t('office.color.none')} documentLabel={t('office.color.document')} customLabel={t('office.color.custom')} addLabel={t('office.color.add')} onPick={(next) => setTabColor(store, sheet.id, next)} />,
    }],
  }
  const entries: MenuEntry[] = [
    { id: 'rename', label: t('sheets.tab.rename'), icon: PencilIcon, shortcut: 'F2', onSelect: () => actions.rename(sheet.id) },
    { id: 'duplicate', label: t('sheets.tab.duplicate'), icon: CopyIcon, onSelect: () => actions.duplicate(sheet.id) },
    color,
    { kind: 'separator', id: 'sep1' },
    { id: 'left', label: t('sheets.tab.moveLeft'), icon: ArrowLeftIcon, disabled: position <= 0, onSelect: () => moveSheetBy(store, sheet.id, -1) },
    { id: 'right', label: t('sheets.tab.moveRight'), icon: ArrowRightIcon, disabled: position < 0 || position >= visible.length - 1, onSelect: () => moveSheetBy(store, sheet.id, 1) },
    { kind: 'separator', id: 'sep2' },
    { id: 'hide', label: t('sheets.tab.hide'), icon: EyeOffIcon, disabled: !canRemove(sheets, sheet.id), onSelect: () => hideSheet(store, sheet.id) },
  ]
  if (hidden.length) entries.push({ id: 'unhide', label: t('sheets.tab.unhide'), icon: EyeIcon, submenu: hidden.map((other) => ({ id: other.id, label: other.name, onSelect: () => showSheet(store, other.id) })) })
  entries.push({ kind: 'separator', id: 'sep3' }, { id: 'delete', label: t('sheets.tab.delete'), icon: Trash2Icon, danger: true, disabled: !canRemove(sheets, sheet.id), onSelect: () => actions.remove(sheet.id) })
  return entries
}

export function allSheetsEntries(store: SheetStore, sheets: readonly SheetMeta[], activeId: string, t: Translator): MenuEntry[] {
  return sheets.map((sheet) => ({
    id: sheet.id,
    label: sheet.state === 'visible' ? sheet.name : t('sheets.tab.hiddenSuffix', { name: sheet.name }),
    selected: sheet.id === activeId,
    icon: sheet.state === 'visible' ? undefined : EyeOffIcon,
    onSelect: () => {
      if (sheet.state !== 'visible') showSheet(store, sheet.id)
      else store.activate(sheet.id)
    },
  }))
}
