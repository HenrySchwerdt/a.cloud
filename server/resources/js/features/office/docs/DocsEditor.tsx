import { useState } from 'react'
import { useT } from '@/i18n'
import docsMark from '@/apps/marks/docs.svg'
import type { CommandHandlers } from '../commands/types'
import { DOCS_COMMANDS } from '../commands/definitions'
import { pending } from '../commands/placeholders'
import { EditorShell } from '../shell/EditorShell'
import { ConflictHost } from '../shell/ConflictHost'
import { useEditorChrome } from '../shell/useEditorChrome'
import type { ModeId } from '../shell/types'
import { useSaveStatus } from '../port/useSaveController'
import type { OfficeSession } from '../session'
import type { DocsChange, DocsModel } from './model'
import { DocsPage } from './DocsPage'
import { DOCS_MENUS } from './menus'
import { docsToolbar } from './toolbar'



export default function DocsEditor({ session }: { session: OfficeSession<DocsModel, DocsChange> }) {
  const t = useT()
  const [mode, setMode] = useState<ModeId>('edit')
  const [view, setView] = useState({ zoom: 1, fontSize: 11, rulers: true })
  const status = useSaveStatus(session.controller)
  const handlers: CommandHandlers = {
    ...pending('undo', 'redo', 'print', 'spelling', 'paintFormat', 'bold', 'italic', 'underline', 'textColor', 'highlight', 'link', 'comment', 'image', 'alignLeft', 'alignCenter', 'alignRight', 'alignJustify', 'lineSpacing', 'checklist', 'bullets', 'numbering', 'indentLess', 'indentMore', 'clearFormat', 'styleNormal', 'styleTitle', 'styleSubtitle', 'styleH1', 'styleH2', 'styleH3'),
    rulers: () => setView({ ...view, rulers: !view.rulers }),
    zoomIn: () => setView({ ...view, zoom: Math.min(2, view.zoom + 0.1) }),
    zoomOut: () => setView({ ...view, zoom: Math.max(0.5, view.zoom - 0.1) }),
    zoomFit: () => setView({ ...view, zoom: 1 }),
  }
  const { commands, context } = useEditorChrome(DOCS_COMMANDS, session.actions, handlers, { active: new Set(view.rulers ? ['rulers'] : []) })
  const toolbar = docsToolbar(context, {
    zoom: view.zoom,
    onZoom: (zoom) => setView({ ...view, zoom }),
    fontSize: view.fontSize,
    onFontSize: (fontSize) => setView({ ...view, fontSize }),
  })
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
      readOnly={session.readOnly || mode === 'view'}
      showHistory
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
      <DocsPage zoom={view.zoom} showRulers={view.rulers}>
        <p style={{ margin: 0, minHeight: '1.2em' }} />
      </DocsPage>
      <ConflictHost key={status.kind} status={status} name={session.file.name} saveCopy={(name) => session.actions.saveCopy(name, null)} reload={session.actions.reload} />
    </EditorShell>
  )
}
