import '../fonts/office-fonts.css'
import { use, useReducer, useSyncExternalStore } from 'react'
import { useT, useLocale } from '@/i18n'
import { DOCS_COMMANDS } from '../commands/definitions'
import { useEditorChrome } from '../shell/useEditorChrome'
import { EditorShell } from '../shell/EditorShell'
import { ConflictHost } from '../shell/ConflictHost'
import { useLeaveFlush } from '../port/useLeaveFlush'
import { useSessionFile } from '../shell/useSessionFile'
import { useSaveStatus } from '../port/useSaveController'
import type { OfficeSession } from '../session'
import { mergeCells, splitCell } from 'prosemirror-tables'
import { DOCS_CONTEXT_MENU } from './contextMenu'
import { menuEntries } from '../shell/menuEntries'
import { pruneEntries } from '../shell/pruneMenu'
import { useShortcutStyle } from '../shell/shortcutStyle'
import { notify, notifyError } from '@/ui/hooks/snackbar'
import { DocsPage } from './DocsPage'
import { TableMenu } from './TableMenu'
import { DocsDialogs } from './DocsDialogs'
import { FindBar } from './FindBar'
import { OutlinePanel } from './OutlinePanel'
import { CommentsPanel } from './CommentsPanel'
import { DocsEngine } from './engine/DocsEngine'
import { openDocument } from './openDocument'
import { docsHandlers } from './handlers'
import { DOCS_MENUS } from './menus'
import type { DocsChange, DocsModel } from './model'
import { docsToolbar } from './toolbar'
import { INITIAL_UI, uiReducer } from './uiState'
import { FileTextIcon } from 'lucide-react'

const SPACINGS: readonly (readonly [string, number])[] = [['spacingSingle', 1], ['spacing115', 1.15], ['spacing15', 1.5], ['spacingDouble', 2]]

function spacingActive(line: number): string[] {
  const hit = SPACINGS.find(([, value]) => Math.abs(value - line) < 0.03)
  return hit ? [hit[0]] : []
}

type Props = { session: OfficeSession<DocsModel, DocsChange> }

export default function DocsEditor({ session }: Props) {
  const t = useT()
  const locale = useLocale()
  const model = use(session.model())
  const opened = openDocument(session, model, t('office.docs.canvas'), locale)
  if (!opened.ok) {
    return (
      <div className="grid justify-items-start gap-4 p-8">
        <h2 className="text-lg font-semibold">{t('office.docs.cannotOpen')}</h2>
        <p className="text-muted-foreground">{opened.reason}</p>
      </div>
    )
  }
  return <Workspace session={session} engine={opened.engine} />
}

function Workspace({ session, engine }: Props & { engine: DocsEngine }) {
  const t = useT()
  const [ui, dispatch] = useReducer(uiReducer, INITIAL_UI)
  const activeComment = useSyncExternalStore(engine.subscribe, engine.getActiveComment, engine.getActiveComment)
  const file = useSessionFile(session)
  const status = useSaveStatus(session.controller)
  useLeaveFlush(session.controller)
  const toolbarState = useSyncExternalStore(engine.subscribe, engine.getToolbar, engine.getToolbar)
  const editorState = useSyncExternalStore(engine.subscribe, engine.getState, engine.getState)
  const makeCopy = () => {
    session.actions.saveCopy(t('office.copy.name', { name: session.file.name }), engine.model()).then(
      (name) => notify(t('office.copy.created', { name })),
      () => notifyError(t('office.copy.failed')),
    )
  }
  const handlers = { ...docsHandlers(engine, ui, dispatch, () => session.controller.flush()), makeCopy }
  const { commands, context } = useEditorChrome(
    DOCS_COMMANDS,
    session.actions,
    handlers,
    {
      active: new Set([...(ui.rulers ? ['rulers'] : []), ...(toolbarState.bold ? ['bold'] : []), ...(toolbarState.italic ? ['italic'] : []), ...(toolbarState.underline ? ['underline'] : []), ...(toolbarState.strike ? ['strike'] : []), ...(toolbarState.superscript ? ['superscript'] : []), ...(toolbarState.subscript ? ['subscript'] : []), ...(toolbarState.list === 'bullet' ? ['bullets'] : []), ...(toolbarState.list === 'ordered' ? ['numbering'] : []), ...(toolbarState.list === 'check' ? ['checklist'] : []), ...(toolbarState.link ? ['link'] : []), ...(toolbarState.painting ? ['paintFormat'] : []), ...spacingActive(toolbarState.lineSpacing)]),
      disabled: new Set([...(toolbarState.canUndo ? [] : ['undo']), ...(toolbarState.canRedo ? [] : ['redo']), ...(mergeCells(editorState) ? [] : ['tMerge']), ...(splitCell(editorState) ? [] : ['tSplit'])]),
      hidden: new Set(toolbarState.inTable ? [] : ['tRowAbove', 'tRowBelow', 'tColLeft', 'tColRight', 'tRowDelete', 'tColDelete', 'tDelete', 'tMerge', 'tSplit']),
    },
  )
  const toolbar = docsToolbar(context, engine, toolbarState, ui, dispatch)
  const shortcutStyle = useShortcutStyle()
  return (
    <EditorShell
      file={file}
      user={session.user}
      mark={FileTextIcon}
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
      custom={{ tableGrid: (close) => <TableMenu engine={engine} close={close} /> }}
      onHistory={session.actions.showHistory}
    >
      <DocsPage engine={engine} readOnly={session.readOnly || ui.mode === 'view'} zoom={ui.zoom} showRulers={ui.rulers} onOutline={() => dispatch({ type: 'toggleOutline' })} dispatch={dispatch} hf={ui.hf} contextEntries={menuEntries(pruneEntries(DOCS_CONTEXT_MENU, commands), { t, commands, style: shortcutStyle, custom: {}, close: () => undefined }, 'ctx')}>
        {ui.outline ? <OutlinePanel engine={engine} onClose={() => dispatch({ type: 'toggleOutline' })} /> : null}
        {ui.comments || activeComment !== null ? <CommentsPanel engine={engine} me={session.user.name} readOnly={session.readOnly || ui.mode === 'view'} composing={ui.composing} onComposed={() => dispatch({ type: 'comments', open: true })} onClose={() => (engine.setActiveComment(null), dispatch({ type: 'comments', open: false }))} /> : null}
        {ui.find ? <FindBar engine={engine} mode={ui.find} onMode={(mode) => dispatch({ type: 'find', mode })} /> : null}
      </DocsPage>
      <DocsDialogs engine={engine} ui={ui} dispatch={dispatch} />
      <ConflictHost key={status.kind} status={status} name={session.file.name} saveCopy={(name) => session.actions.saveCopy(name, engine.model())} reload={session.actions.reload} />
    </EditorShell>
  )
}
