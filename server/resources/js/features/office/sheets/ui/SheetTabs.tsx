import { useRef, useState, type DragEvent, type KeyboardEvent } from 'react'
import { IconButton } from '@/ui/Button'
import { ConfirmDialog } from '@/ui/ConfirmDialog'
import { InlineInput, RowButton } from '@/ui/kit'
import { ContextMenu, Menu } from '@/ui/Menu'
import { cn } from '@/ui/shadcn/utils'
import { useT } from '@/i18n'
import type { SheetStore } from '../engine/SheetStore'
import { commitEdit } from '../engine/editing'
import { addSheet, defaultSheetName, deleteSheet, duplicateSheet, moveSheet, moveSheetBy, renameSheet } from '../engine/sheetOps'
import type { NameProblem } from '../engine/sheetRefs'
import type { SheetMeta } from '../engine/state'
import { allSheetsEntries, tabEntries } from './tabMenu'
import { useSheet } from './useSheet'
import { ChevronDownIcon, MenuIcon, PlusIcon } from 'lucide-react'

type TabUi = { renaming: string | null; deleting: string | null; dropAt: string | null; dragging: string | null }
const IDLE: TabUi = { renaming: null, deleting: null, dropAt: null, dragging: null }

export function SheetTabs({ store }: { store: SheetStore }) {
  const t = useT()
  const sheets = useSheet(store, (state) => state.sheets)
  const activeId = useSheet(store, (state) => state.activeId)
  const writable = useSheet(store, (state) => state.writable)
  const [ui, setUi] = useState<TabUi>(IDLE)
  const tabs = useRef(new Map<string, HTMLElement>())
  const { renaming, deleting, dropAt, dragging } = ui
  const setRenaming = (id: string | null) => setUi((previous) => ({ ...previous, renaming: id }))
  const setDeleting = (id: string | null) => setUi((previous) => ({ ...previous, deleting: id }))
  const doomed = sheets.find((sheet) => sheet.id === deleting)
  const actions = {
    rename: (id: string) => setRenaming(id),
    remove: (id: string) => setDeleting(id),
    duplicate: (id: string) => duplicateSheet(store, id, t('sheets.tab.copyOf', { name: '{name}' })),
  }
  const add = () => {
    commitEdit(store)
    addSheet(store, defaultSheetName(t('office.sheet.default', { n: '{n}' }), store.state.sheets.map((sheet) => sheet.name)))
  }
  const activate = (id: string) => { commitEdit(store); store.activate(id) }
  const onKeyDown = (event: KeyboardEvent<HTMLElement>, sheet: SheetMeta) => {
    const visible = store.state.sheets.filter((other) => other.state === 'visible')
    const index = visible.findIndex((other) => other.id === sheet.id)
    const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
    if (step && event.altKey && event.shiftKey && writable) {
      event.preventDefault()
      moveSheetBy(store, sheet.id, step)
    } else if (step) {
      const next = visible[index + step]
      if (!next) return
      event.preventDefault()
      activate(next.id)
      tabs.current.get(next.id)?.focus()
    } else if (event.key === 'F2' && writable) {
      event.preventDefault()
      setRenaming(sheet.id)
    }
  }
  const onDrop = (event: DragEvent, target: SheetMeta) => {
    event.preventDefault()
    const id = dragging
    setUi((previous) => ({ ...previous, dragging: null, dropAt: null }))
    if (id) moveSheet(store, id, store.state.sheets.findIndex((sheet) => sheet.id === target.id))
  }
  return (
    <div className="flex h-row flex-none items-center gap-1 border-t border-border bg-sidebar px-2 text-muted-foreground">
      {writable && <IconButton icon={PlusIcon} label={t('office.sheet.tab.add')} small onClick={add} />}
      <Menu align="start" side="top" entries={allSheetsEntries(store, sheets, activeId, t)} trigger={<IconButton icon={MenuIcon} label={t('office.sheet.tab.all')} small />} />
      <div role="tablist" className="ml-2 flex min-w-0 items-center gap-0.5 overflow-x-auto">
        {sheets.filter((sheet) => sheet.state === 'visible').map((sheet) => {
          const active = sheet.id === activeId
          const entries = writable ? tabEntries(store, sheets, sheet, t, actions) : []
          return (
            <ContextMenu key={sheet.id} entries={entries} disabled={!writable} onOpen={() => activate(sheet.id)}>
              <div
                draggable={writable && renaming !== sheet.id}
                onDragStart={(event) => { setUi((previous) => ({ ...previous, dragging: sheet.id })); event.dataTransfer.effectAllowed = 'move' }}
                onDragOver={(event) => { if (dragging) { event.preventDefault(); setUi((previous) => ({ ...previous, dropAt: sheet.id })) } }}
                onDragLeave={() => setUi((previous) => ({ ...previous, dropAt: null }))}
                onDragEnd={() => setUi((previous) => ({ ...previous, dragging: null, dropAt: null }))}
                onDrop={(event) => onDrop(event, sheet)}
                className={cn('flex flex-none items-center rounded-sm', active && 'bg-selected text-selected-foreground', dropAt === sheet.id && dragging !== sheet.id && 'ring-2 ring-primary')}>
                {renaming === sheet.id ? (
                  <TabRename store={store} sheet={sheet} onDone={() => { setRenaming(null); store.focusGrid() }} />
                ) : (
                  <RowButton ref={(element: HTMLButtonElement | null) => { if (element) tabs.current.set(sheet.id, element); else tabs.current.delete(sheet.id) }} role="tab" aria-selected={active} tabIndex={active ? 0 : -1}
                    onClick={() => activate(sheet.id)} onDoubleClick={() => writable && setRenaming(sheet.id)} onKeyDown={(event) => onKeyDown(event, sheet)}
                    className={cn('min-h-dense h-dense w-auto gap-1 px-3 whitespace-nowrap', active && 'font-medium', sheet.tabColor && 'border-b-2', active && writable && 'pr-0')}
                    style={sheet.tabColor ? { borderBottomColor: sheet.tabColor } : undefined}>
                    {sheet.name}
                  </RowButton>
                )}
                {active && writable && renaming !== sheet.id && (
                  <Menu align="start" side="top" entries={entries} trigger={<IconButton icon={ChevronDownIcon} label={t('office.sheet.tab.menu')} small />} />
                )}
              </div>
            </ContextMenu>
          )
        })}
      </div>
      {doomed && (
        <ConfirmDialog title={t('sheets.tab.deleteTitle', { name: doomed.name })} description={t('sheets.tab.deleteBody')} confirmLabel={t('sheets.tab.delete')} cancelLabel={t('office.common.cancel')}
          onConfirm={() => { deleteSheet(store, doomed.id); setDeleting(null) }} onCancel={() => setDeleting(null)} />
      )}
    </div>
  )
}

function TabRename({ store, sheet, onDone }: { store: SheetStore; sheet: SheetMeta; onDone: () => void }) {
  const t = useT()
  const [typed, setTyped] = useState<string | null>(null)
  const text = typed ?? sheet.name
  const [problem, setProblem] = useState<NameProblem | null>(null)
  const commit = (leave: boolean) => {
    const result = renameSheet(store, sheet.id, text)
    setProblem(result)
    if (!result || leave) onDone()
  }
  return (
    <div className="flex flex-col">
      <InlineInput label={t('sheets.tab.rename.label')} value={text} autoFocus selectOnFocus width={144} height={24}
        onChange={(event) => { setTyped(event.target.value); setProblem(null) }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') { event.preventDefault(); commit(false) }
          else if (event.key === 'Escape') { event.preventDefault(); onDone() }
          event.stopPropagation()
        }}
        onBlur={() => commit(true)}
        inputProps={{ 'aria-invalid': problem !== null, title: problem ? t(`sheets.tab.name.${problem}`) : undefined }} />
      {problem && <span role="alert" className="absolute bottom-full mb-1 rounded-md border border-border bg-popover px-2 py-1 text-xs text-destructive">{t(`sheets.tab.name.${problem}`)}</span>}
    </div>
  )
}
