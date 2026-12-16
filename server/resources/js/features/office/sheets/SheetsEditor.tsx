import { useState } from 'react'
import Box from '@mui/material/Box'
import { useT } from '@/i18n'
import sheetsMark from '@/apps/marks/sheets.svg'
import type { CommandHandlers } from '../commands/types'
import { SHEETS_COMMANDS } from '../commands/definitions'
import { pending } from '../commands/placeholders'
import { EditorShell } from '../shell/EditorShell'
import { ConflictHost } from '../shell/ConflictHost'
import { useEditorChrome } from '../shell/useEditorChrome'
import type { ModeId } from '../shell/types'
import { useSaveStatus } from '../port/useSaveController'
import type { OfficeSession } from '../session'
import type { SheetsChange, SheetsModel } from './model'
import { GridPreview } from './GridPreview'
import { SHEETS_MENUS } from './menus'
import { FormulaBar, SheetTabs } from './SheetChrome'
import { sheetsToolbar } from './toolbar'



export default function SheetsEditor({ session }: { session: OfficeSession<SheetsModel, SheetsChange> }) {
  const t = useT()
  const [mode, setMode] = useState<ModeId>('edit')
  const [view, setView] = useState({ zoom: 1, fontSize: 10, formulaBar: true })
  const status = useSaveStatus(session.controller)
  const handlers: CommandHandlers = {
    ...pending('undo', 'redo', 'print', 'paintFormat', 'currency', 'percent', 'decimalLess', 'decimalMore', 'bold', 'italic', 'strike', 'textColor', 'fillColor', 'borders', 'merge', 'unmerge', 'alignLeft', 'alignCenter', 'alignRight', 'wrap', 'valign', 'rotate', 'link', 'comment', 'chart', 'filter', 'sum'),
    formulaBar: () => setView({ ...view, formulaBar: !view.formulaBar }),
    zoomIn: () => setView({ ...view, zoom: Math.min(2, view.zoom + 0.1) }),
    zoomOut: () => setView({ ...view, zoom: Math.max(0.5, view.zoom - 0.1) }),
  }
  const { commands, context } = useEditorChrome(SHEETS_COMMANDS, session.actions, handlers, { active: new Set(view.formulaBar ? ['formulaBar'] : []) })
  const toolbar = sheetsToolbar(context, { zoom: view.zoom, onZoom: (zoom) => setView({ ...view, zoom }), fontSize: view.fontSize, onFontSize: (fontSize) => setView({ ...view, fontSize }) })
  return (
    <EditorShell
      file={session.file}
      user={session.user}
      mark={sheetsMark}
      markLabel={t('office.header.back')}
      homeHref="/files"
      menus={SHEETS_MENUS}
      commands={commands}
      toolbar={toolbar}
      status={status}
      readOnly={session.readOnly || mode === 'view'}
      showHistory={false}
      mode={mode}
      onModeChange={setMode}
      onRename={session.actions.rename}
      onToggleStar={session.actions.toggleStar}
      onMove={session.actions.move}
      onShare={session.actions.share}
      onCopyLink={session.actions.copyLink}
      onHistory={session.actions.showHistory}
      onComments={() => undefined}
    >
      <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        {view.formulaBar ? <FormulaBar reference="A1" formula="" onFormula={() => undefined} /> : null}
        <GridPreview zoom={view.zoom} />
        <SheetTabs names={[t('office.sheet.default', { n: 1 })]} active={0} onSelect={() => undefined} onAdd={() => undefined} />
      </Box>
      <ConflictHost key={status.kind} status={status} name={session.file.name} saveCopy={(name) => session.actions.saveCopy(name, null)} reload={session.actions.reload} />
    </EditorShell>
  )
}
