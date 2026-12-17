import { useSyncExternalStore } from 'react'
import { Link, usePage } from '@inertiajs/react'
import { useT } from '@/i18n'
import { Callout } from '@/ui/Callout'
import { EditorHost } from '@/ui/editor/EditorHost'
import { EngineSession } from '@/ui/editor/engine/session'
import { useEngineSession } from '@/ui/hooks/useEngineSession'
import { useSubscription } from '@/ui/hooks/useSubscription'
import { later } from '@/ui/timers'
import { CollabPresence, useCollab } from '@/features/collab/light'
import { SaveController } from '../port/SaveController'
import { SaveIndicator } from '../shell/SaveIndicator'
import type { OfficeEditorProps } from '../pageProps'
import type { EditorAdapter } from '@/ui/editor/adapter'
import type { EngineKind } from '@/ui/editor/engine/types'
import { documentAdapter } from './adapters/document'
import { spreadsheetAdapter } from './adapters/spreadsheet'
import { createBytesPort, type BytesChange } from './bytesPort'
import { loadFonts } from './fonts'
import { EDITOR_LABELS, SHEET_LABELS } from './labels'
import { focusOf, marksOf } from './presence'

type Extra = SaveController<Uint8Array, BytesChange>

type Profile = { kind: EngineKind; adapter: EditorAdapter; format: string; labels: typeof EDITOR_LABELS }

const PROFILES: Readonly<Partial<Record<OfficeEditorProps['kind'], Profile>>> = {
  document: { kind: 'document', adapter: documentAdapter, format: 'docx', labels: EDITOR_LABELS },
  spreadsheet: { kind: 'spreadsheet', adapter: spreadsheetAdapter, format: 'xlsx', labels: SHEET_LABELS },
}

function profileOf(editor: OfficeEditorProps): Profile {
  return PROFILES[editor.kind] ?? { kind: 'document', adapter: documentAdapter, format: 'docx', labels: EDITOR_LABELS }
}

async function start(editor: OfficeEditorProps): Promise<{ session: EngineSession; extra: Extra }> {
  const port = createBytesPort(editor.file.id)
  const session = await EngineSession.open(profileOf(editor).kind, editor.file.name, await port.loadModel(), editor.kind === 'document' ? await loadFonts() : [])
  const controller = new SaveController<Uint8Array, BytesChange>({
    port,
    revision: editor.revision,
    checkpointSeconds: editor.limits.checkpointSeconds,
    merge: (_, later) => later,
    scheduler: { later, now: () => Date.now() },
  })
  session.onRun = (_command, _params, outcome) => {
    if (outcome.changed) controller.change({ bytes: () => session.save(profileOf(editor).format) })
  }
  return { session, extra: controller }
}

function Ready({ editor, session, controller }: { editor: OfficeEditorProps; session: EngineSession; controller: Extra }) {
  const status = useSyncExternalStore(controller.subscribe, controller.getStatus, controller.getStatus)
  const t = useT()
  const userId = usePage().props.me?.id ?? 0
  const collab = useCollab({ fileId: editor.file.id, revision: editor.revision, userId, host: session })
  useSubscription(session.subscribe, () => collab.setFocus(focusOf(session.view(), false)))
  const readOnly = editor.permission === 'view' || editor.readOnly !== null || collab.permission === 'view'
  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <header className="flex min-h-control items-center gap-3 border-b border-border px-3 py-1">
        <Link href="/files" className="text-sm text-muted-foreground hover:text-foreground">Files</Link>
        <h1 className="min-w-0 flex-1 truncate text-base font-semibold">{editor.file.name}</h1>
        <CollabPresence participants={collab.roster} youConnection={collab.you?.connection ?? null} />
        <SaveIndicator status={status} />
      </header>
      {editor.readOnly ? <div className="px-3 py-2"><Callout tone="warning" title={t('office.readonly')}>{editor.readOnly.message}</Callout></div> : null}
      <div className="min-h-0 flex-1">
        <EditorHost session={session} adapter={profileOf(editor).adapter} readOnly={readOnly} label={editor.file.name} labels={profileOf(editor).labels} remotes={marksOf(collab.roster, collab.you?.connection ?? null)} />
      </div>
    </div>
  )
}

export default function EnginePage({ editor }: { editor: OfficeEditorProps }) {
  const load = useEngineSession(editor.file.id, () => start(editor))
  if (load.kind === 'loading') return <p role="status" className="p-6 text-sm text-muted-foreground">Loading the document engine…</p>
  if (load.kind === 'failed') return <p role="alert" className="p-6 text-sm text-destructive">{load.message}</p>
  return <Ready editor={editor} session={load.session} controller={load.extra} />
}
