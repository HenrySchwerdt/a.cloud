import '../fonts/office-fonts.css'
import { use, useReducer, useSyncExternalStore } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useT, useLocale } from '@/i18n'
import docsMark from '@/apps/marks/docs.svg'
import { DOCS_COMMANDS } from '../commands/definitions'
import { useEditorChrome } from '../shell/useEditorChrome'
import { EditorShell } from '../shell/EditorShell'
import { ConflictHost } from '../shell/ConflictHost'
import { useLeaveFlush } from '../port/useLeaveFlush'
import { useSaveStatus } from '../port/useSaveController'
import type { OfficeSession } from '../session'
import { DocsPage } from './DocsPage'
import { DocsDialogs } from './DocsDialogs'
import { FindBar } from './FindBar'
import { OutlinePanel } from './OutlinePanel'
import { DocsEngine } from './engine/DocsEngine'
import { openDocument } from './openDocument'
import { docsHandlers } from './handlers'
import { DOCS_MENUS } from './menus'
import type { DocsChange, DocsModel } from './model'
import { docsToolbar } from './toolbar'
import { INITIAL_UI, uiReducer } from './uiState'

type Props = { session: OfficeSession<DocsModel, DocsChange> }

export default function DocsEditor({ session }: Props) {
  const t = useT()
  const locale = useLocale()
  const model = use(session.model())
  const opened = openDocument(session, model, t('office.docs.canvas'), locale)
  if (!opened.ok) {
    return (
      <Box sx={{ p: 4, display: 'grid', gap: 2, justifyItems: 'start' }}>
        <Typography variant="h6">{t('office.docs.cannotOpen')}</Typography>
        <Typography color="text.secondary">{opened.reason}</Typography>
      </Box>
    )
  }
  return <Workspace session={session} engine={opened.engine} />
}

function Workspace({ session, engine }: Props & { engine: DocsEngine }) {
  const t = useT()
  const [ui, dispatch] = useReducer(uiReducer, INITIAL_UI)
  const status = useSaveStatus(session.controller)
  useLeaveFlush(session.controller)
  const toolbarState = useSyncExternalStore(engine.subscribe, engine.getToolbar, engine.getToolbar)
  const handlers = docsHandlers(engine, ui, dispatch, () => session.controller.flush())
  const { commands, context } = useEditorChrome(
    DOCS_COMMANDS,
    session.actions,
    handlers,
    {
      active: new Set([...(ui.rulers ? ['rulers'] : []), ...(toolbarState.bold ? ['bold'] : []), ...(toolbarState.italic ? ['italic'] : []), ...(toolbarState.underline ? ['underline'] : []), ...(toolbarState.strike ? ['strike'] : []), ...(toolbarState.superscript ? ['superscript'] : []), ...(toolbarState.subscript ? ['subscript'] : []), ...(toolbarState.list === 'bullet' ? ['bullets'] : []), ...(toolbarState.list === 'ordered' ? ['numbering'] : []), ...(toolbarState.list === 'check' ? ['checklist'] : []), ...(toolbarState.link ? ['link'] : [])]),
      disabled: new Set([...(toolbarState.canUndo ? [] : ['undo']), ...(toolbarState.canRedo ? [] : ['redo']), ...(toolbarState.inTable ? [] : ['tRowAbove', 'tRowBelow', 'tColLeft', 'tColRight', 'tRowDelete', 'tColDelete', 'tDelete', 'tMerge', 'tSplit'])]),
    },
  )
  const toolbar = docsToolbar(context, engine, toolbarState, ui, dispatch)
  return (
    <EditorShell
      file={session.file}
      user={session.user}
      mark={docsMark}
      markLabel={t('office.header.back')}
      homeHref="/files"
      menus={DOCS_MENUS}
      commands={commands}
      toolbar={toolbar}
      status={status}
      readOnly={session.readOnly || ui.mode === 'view'}
      showHistory
      mode={ui.mode}
      onModeChange={(mode) => {
        engine.setReadOnly(session.readOnly || mode === 'view')
        dispatch({ type: 'mode', mode })
      }}
      onRename={session.actions.rename}
      onToggleStar={session.actions.toggleStar}
      onMove={session.actions.move}
      onShare={session.actions.share}
      onCopyLink={session.actions.copyLink}
      onHistory={session.actions.showHistory}
    >
      <DocsPage engine={engine} zoom={ui.zoom} showRulers={ui.rulers} onOutline={() => dispatch({ type: 'toggleOutline' })}>
        {ui.outline ? <OutlinePanel engine={engine} onClose={() => dispatch({ type: 'toggleOutline' })} /> : null}
        {ui.find ? <FindBar engine={engine} mode={ui.find} onMode={(mode) => dispatch({ type: 'find', mode })} /> : null}
      </DocsPage>
      <DocsDialogs engine={engine} ui={ui} dispatch={dispatch} />
      <ConflictHost key={status.kind} status={status} name={session.file.name} saveCopy={(name) => session.actions.saveCopy(name, engine.model())} reload={session.actions.reload} />
    </EditorShell>
  )
}
