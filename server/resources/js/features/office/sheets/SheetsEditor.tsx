import { use, useState } from 'react'
import { useLocale, useT } from '@/i18n'
import { execClipboard, readText } from '@/ui/hooks/clipboard'
import type { CommandHandlers } from '../commands/types'
import { SHEETS_COMMANDS } from '../commands/definitions'
import { EditorShell } from '../shell/EditorShell'
import { ConflictHost } from '../shell/ConflictHost'
import { useEditorChrome } from '../shell/useEditorChrome'
import type { ModeId } from '../shell/types'
import { useSaveStatus } from '../port/useSaveController'
import { useLeaveFlush } from '../port/useLeaveFlush'
import type { OfficeSession } from '../session'
import { spawnCalcWorker } from './calc/spawn'
import { pasteClipboard } from './engine/clipboard'
import { activeStyleOf } from './engine/read'
import { sheetHandlers, styleToggles } from './handlers'
import { commitEdit } from './engine/editing'
import { addSheet, defaultSheetName } from './engine/sheetOps'
import { SheetStore } from './engine/SheetStore'
import type { SheetsChange, SheetsModel } from './model'
import { SHEETS_MENUS } from './menus'
import { sheetsToolbar } from './toolbar'
import { CustomFormatDialog } from './ui/CustomFormatDialog'
import { ConditionalDialog } from './ui/ConditionalDialog'
import { ChartDialog } from './ui/ChartDialog'
import { ValidationDialog } from './ui/ValidationDialog'
import { FormulaBar } from './ui/FormulaBar'
import { GridView } from './GridView'
import { SheetTabs } from './ui/SheetTabs'
import { StatusBar } from './ui/StatusBar'
import { Notice } from './ui/Notice'
import { useSheet } from './ui/useSheet'
import { useRunWhen } from '@/ui/hooks/useRunWhen'
import { SheetIcon } from 'lucide-react'

type Props = { session: OfficeSession<SheetsModel, SheetsChange> }

const stores = new WeakMap<object, SheetStore>()

function storeFor(session: OfficeSession<SheetsModel, SheetsChange>, model: SheetsModel, locale: 'de' | 'en', readOnly: boolean): SheetStore {
  const known = stores.get(session)
  if (known) return known
  const store = new SheetStore(model, { locale, writable: !session.readOnly && !readOnly, onChange: (change) => session.controller.change(change), spawn: spawnCalcWorker })
  stores.set(session, store)
  return store
}

export default function SheetsEditor({ session }: Props) {
  const initial = use(session.model())
  if (!initial.sheets.length || !initial.sheets.some((sheet) => sheet.state === 'visible')) {
    return <p className="p-8 text-base">{initial.activeSheet || 'No visible worksheets'}</p>
  }
  return <Workspace session={session} initial={initial} />
}

function Workspace({ session, initial }: Props & { initial: SheetsModel }) {
  const t = useT()
  const locale = useLocale()
  const [mode, setMode] = useState<ModeId>('edit')
  const [view, setView] = useState({ formulaBar: true, customFormat: false })
  const store = storeFor(session, initial, locale, mode === 'view')
  useRunWhen(mode === 'view', () => store.set({ writable: false }))
  useRunWhen(mode === 'edit' && !session.readOnly, () => store.set({ writable: true }))
  const zoom = useSheet(store, (state) => state.zoom)
  const canUndo = useSheet(store, (state) => state.canUndo)
  const canRedo = useSheet(store, (state) => state.canRedo)
  const writable = useSheet(store, (state) => state.writable)
  const panel = useSheet(store, (state) => state.panel)
  const filtered = useSheet(store, (state) => state.data.get(state.activeId)?.autoFilter !== null)
  const status = useSaveStatus(session.controller)
  useLeaveFlush(session.controller)
  const focusGrid = () => store.focusGrid()
  const clip = (command: 'copy' | 'cut') => () => { store.focusGrid(); execClipboard(command) }
  const style = useSheet(store, (state) => activeStyleOf(state))
  useSheet(store, (state) => state.selection)
  const handlers: CommandHandlers = {
    ...sheetHandlers(store),
    ...(canUndo && writable ? { undo: () => store.undo() } : {}),
    ...(canRedo && writable ? { redo: () => store.redo() } : {}),
    ...(writable ? { cut: clip('cut'), paste: () => { void readText().then((text) => { if (text) pasteClipboard(store, { html: '', text }, 'all') }) } } : {}),
    copy: clip('copy'),
    newSheet: () => { commitEdit(store); addSheet(store, defaultSheetName(t('office.sheet.default', { n: '{n}' }), store.state.sheets.map((sheet) => sheet.name))) },
    formulaBar: () => { commitEdit(store); setView((previous) => ({ ...previous, formulaBar: !previous.formulaBar })) },
    zoomIn: () => store.set({ zoom: Math.min(2, Math.round((zoom + 0.1) * 10) / 10) }),
    zoomOut: () => store.set({ zoom: Math.max(0.5, Math.round((zoom - 0.1) * 10) / 10) }),
  }
  const { commands, context } = useEditorChrome(SHEETS_COMMANDS, session.actions, handlers, { active: new Set([...styleToggles(style), ...(view.formulaBar ? ['formulaBar'] : []), ...(filtered ? ['filter'] : [])]) })
  const toolbar = sheetsToolbar(context, store, { zoom, onZoom: (next) => store.set({ zoom: next }), onCustomFormat: () => setView((previous) => ({ ...previous, customFormat: true })) })
  return (
    <EditorShell file={session.file} user={session.user} mark={SheetIcon} markLabel={t('office.header.back')} homeHref="/files"
      menus={SHEETS_MENUS} commands={commands} toolbar={toolbar} status={status}
      readOnly={!writable} showHistory={false} mode={mode}
      onModeChange={(next) => { commitEdit(store); setMode(next) }}
      onRename={session.actions.rename} onToggleStar={session.actions.toggleStar} onMove={session.actions.move}
      onShare={session.actions.share} onHistory={session.actions.showHistory}>
      <div className="relative flex min-h-0 flex-1 flex-col print:block">
        {view.formulaBar && <div className="print:hidden"><FormulaBar store={store} focusGrid={focusGrid} /></div>}
        <GridView store={store} commands={commands} />
        <div className="print:hidden"><StatusBar store={store} /></div>
        <div className="print:hidden"><SheetTabs store={store} /></div>
      </div>
      {panel === 'conditional' && <ConditionalDialog store={store} />}
      {panel === 'validation' && <ValidationDialog store={store} />}
      {panel === 'chart' && <ChartDialog store={store} />}
      <Notice store={store} />
      {view.customFormat && <CustomFormatDialog store={store} onClose={() => { setView((previous) => ({ ...previous, customFormat: false })); store.focusGrid() }} />}
      <ConflictHost key={status.kind} status={status} name={session.file.name}
        saveCopy={(name) => session.actions.saveCopy(name, initial)} reload={session.actions.reload} />
    </EditorShell>
  )
}
