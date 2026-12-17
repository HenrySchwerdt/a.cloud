import { useReducer, useSyncExternalStore } from 'react'
import { router, usePage } from '@inertiajs/react'
import { useT } from '@/i18n'
import { Callout } from '@/ui/Callout'
import { EditorHost } from '@/ui/editor/EditorHost'
import { EngineSession } from '@/ui/editor/engine/session'
import { useEngineSession } from '@/ui/hooks/useEngineSession'
import { useRunWhen } from '@/ui/hooks/useRunWhen'
import { useSubscription } from '@/ui/hooks/useSubscription'
import { later } from '@/ui/timers'
import { useCollab } from '@/features/collab/light'
import { ShareDialog } from '@/features/share'
import { SaveController } from '../port/SaveController'
import { VersionsDialog } from '../shell/VersionsDialog'
import { EngineHeader } from './EngineHeader'
import type { SaveStatus } from '../port/types'
import type { OfficeEditorProps } from '../pageProps'
import type { EditorAdapter } from '@/ui/editor/adapter'
import type { EngineKind } from '@/ui/editor/engine/types'
import { documentAdapter } from './adapters/document'
import { pdfAdapter } from './adapters/pdf'
import { prepareFor } from './adapters/pdf/prepare'
import { presentationAdapter } from './adapters/presentation'
import { spreadsheetAdapter } from './adapters/spreadsheet'
import { autocorrectPreferred } from './adapters/document/ViewControls'
import { createBytesPort, type BytesChange } from './bytesPort'
import { loadFonts } from './fonts'
import { useEditorLabels } from './labels'
import { focusOf, marksOf } from './presence'
import { useSharedMode } from './useSharedMode'

type Extra = SaveController<Uint8Array, BytesChange>

type Profile = { kind: EngineKind; adapter: EditorAdapter; format: string }

const PROFILES: Readonly<Partial<Record<OfficeEditorProps['kind'], Profile>>> = {
  document: { kind: 'document', adapter: documentAdapter, format: 'docx' },
  spreadsheet: { kind: 'spreadsheet', adapter: spreadsheetAdapter, format: 'xlsx' },
  presentation: { kind: 'presentation', adapter: presentationAdapter, format: 'pptx' },
  pdf: { kind: 'pdf', adapter: pdfAdapter, format: 'pdf' },
}

function profileOf(editor: OfficeEditorProps): Profile {
  return PROFILES[editor.kind] ?? { kind: 'document', adapter: documentAdapter, format: 'docx' }
}

async function start(editor: OfficeEditorProps): Promise<{ session: EngineSession; extra: Extra }> {
  const port = createBytesPort(editor.file.id)
  const session = await EngineSession.open(profileOf(editor).kind, editor.file.name, await port.loadModel(), editor.kind === 'spreadsheet' || editor.kind === 'pdf' ? [] : await loadFonts())
  if (editor.kind === 'document') session.setAutocorrect(autocorrectPreferred())
  const controller = new SaveController<Uint8Array, BytesChange>({
    port,
    revision: editor.revision,
    checkpointSeconds: editor.limits.checkpointSeconds,
    merge: (_, later) => later,
    scheduler: { later, now: () => Date.now() },
  })
  if (editor.kind === 'pdf') session.prepare = prepareFor(session)
  session.onRun = (_command, _params, outcome) => {
    if (outcome.changed) controller.change({ bytes: () => session.save(profileOf(editor).format) })
  }
  return { session, extra: controller }
}

function collabStatus(pending: number, head: number, saved: number): SaveStatus {
  return pending > 0 || head > saved ? { kind: 'dirty' } : { kind: 'saved' }
}

type Dialog = 'share' | 'versions' | null

type Ui = { palette: boolean; dialog: Dialog; waiting: string | null }

function merge(state: Ui, change: Partial<Ui>): Ui {
  return { ...state, ...change }
}

function Ready({ editor, session, controller }: { editor: OfficeEditorProps; session: EngineSession; controller: Extra }) {
  const status = useSyncExternalStore(controller.subscribe, controller.getStatus, controller.getStatus)
  const labels = useEditorLabels()
  const me = usePage().props.me
  const userId = me?.id ?? 0
  const [ui, patch] = useReducer(merge, { palette: false, dialog: null, waiting: null })
  const { palette, dialog, waiting } = ui
  const setPalette = (open: boolean) => patch({ palette: open })
  const setDialog = (next: Dialog) => patch({ dialog: next })
  const collab = useCollab({ fileId: editor.file.id, revision: editor.revision, userId, host: session })
  const phase = useSharedMode({ session, controller, collab, autocorrect: editor.kind === 'document' ? autocorrectPreferred() : null, onWaiting: (by) => patch({ waiting: by }) })
  const live = phase === 'shared'
  const closed = collab.status === 'revoked' || collab.status === 'view' || (live && collab.status === 'reset')
  useRunWhen(closed, () => {
    session.routeThrough(null)
  })
  const t = useT()
  useSubscription(session.subscribe, () => collab.setFocus(focusOf(session.view(), false)))
  const readOnly = editor.permission === 'view' || editor.readOnly !== null || collab.permission === 'view'
  const you = collab.you?.connection ?? null
  return (
    <div className="flex h-dvh flex-col bg-background text-foreground" data-testid="engine-root" data-collab={collab.status} data-mode={phase} data-pending={collab.pending} data-head={collab.head} data-saved={collab.saved}>
      <EngineHeader editor={editor} user={{ id: userId, name: me?.displayName ?? '' }} status={live ? collabStatus(collab.pending, collab.head, collab.saved) : status} readOnly={readOnly} roster={collab.roster} youConnection={you} paletteLabel={labels.paletteOpen} onPalette={() => setPalette(true)} onShare={() => setDialog('share')} onHistory={() => setDialog('versions')} />
      {waiting !== null ? <div className="px-3 pb-2"><Callout>{t('editor.lockWaiting', { name: waiting })}</Callout></div> : null}
      {editor.readOnly ? <div className="px-3 pb-2"><Callout tone="warning" title={t('office.readonly')}>{editor.readOnly.message}</Callout></div> : null}
      <div className="min-h-0 flex-1">
        <EditorHost session={session} adapter={profileOf(editor).adapter} readOnly={readOnly} label={editor.file.name} labels={labels} collab={live} paletteOpen={palette} onPaletteOpenChange={setPalette} remotes={marksOf(collab.roster, you)} />
      </div>
      {dialog === 'share' ? <ShareDialog entry={editor.file} onClose={() => setDialog(null)} /> : null}
      {dialog === 'versions' ? <VersionsDialog fileId={editor.file.id} canRestore={editor.permission === 'edit'} onClose={() => setDialog(null)} onRestored={() => router.reload()} /> : null}
    </div>
  )
}

export default function EnginePage({ editor }: { editor: OfficeEditorProps }) {
  const labels = useEditorLabels()
  const load = useEngineSession(editor.file.id, () => start(editor))
  if (load.kind === 'loading') return <p role="status" className="p-6 text-sm text-muted-foreground">{labels.loading}</p>
  if (load.kind === 'failed') return <p role="alert" className="p-6 text-sm text-destructive">{load.message}</p>
  return <Ready editor={editor} session={load.session} controller={load.extra} />
}
