import { use, useState } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useLocale, useT } from '@/i18n'
import sheetsMark from '@/apps/marks/sheets.svg'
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
import { SheetStore } from './engine/SheetStore'
import type { SheetsChange, SheetsModel } from './model'
import { SHEETS_MENUS } from './menus'
import { sheetsToolbar } from './toolbar'
import { FormulaBar } from './ui/FormulaBar'
import { GridView } from './GridView'
import { SheetTabs } from './ui/SheetTabs'
import { StatusBar } from './ui/StatusBar'
import { useSheet } from './ui/useSheet'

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
    return <Typography sx={{ p: 4 }}>{initial.activeSheet || 'No visible worksheets'}</Typography>
  }
  return <Workspace session={session} initial={initial} />
}

function Workspace({ session, initial }: Props & { initial: SheetsModel }) {
  const t = useT()
  const locale = useLocale()
  const [mode, setMode] = useState<ModeId>('edit')
  const [view, setView] = useState({ formulaBar: true })
  const store = storeFor(session, initial, locale, mode === 'view')
  const zoom = useSheet(store, (state) => state.zoom)
  const canUndo = useSheet(store, (state) => state.canUndo)
  const canRedo = useSheet(store, (state) => state.canRedo)
  const writable = useSheet(store, (state) => state.writable)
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
    formulaBar: () => { commitEdit(store); setView((previous) => ({ ...previous, formulaBar: !previous.formulaBar })) },
    zoomIn: () => store.set({ zoom: Math.min(2, Math.round((zoom + 0.1) * 10) / 10) }),
    zoomOut: () => store.set({ zoom: Math.max(0.5, Math.round((zoom - 0.1) * 10) / 10) }),
  }
  const { commands, context } = useEditorChrome(SHEETS_COMMANDS, session.actions, handlers, { active: new Set([...styleToggles(style), ...(view.formulaBar ? ['formulaBar'] : [])]) })
  const toolbar = sheetsToolbar(context, store, { zoom, onZoom: (next) => store.set({ zoom: next }) })
  return (
    <EditorShell file={session.file} user={session.user} mark={sheetsMark} markLabel={t('office.header.back')} homeHref="/files"
      menus={SHEETS_MENUS} commands={commands} toolbar={toolbar} status={status}
      readOnly={!writable} showHistory={false} mode={mode}
      onModeChange={(next) => { commitEdit(store); setMode(next) }}
      onRename={session.actions.rename} onToggleStar={session.actions.toggleStar} onMove={session.actions.move}
      onShare={session.actions.share} onHistory={session.actions.showHistory}>
      <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', position: 'relative' }}>
        {view.formulaBar && <FormulaBar store={store} focusGrid={focusGrid} />}
        <GridView store={store} commands={commands} />
        <StatusBar store={store} />
        <SheetTabs store={store} onAdd={() => undefined} />
      </Box>
      <ConflictHost key={status.kind} status={status} name={session.file.name}
        saveCopy={(name) => session.actions.saveCopy(name, initial)} reload={session.actions.reload} />
    </EditorShell>
  )
}
