import { useState, useSyncExternalStore } from 'react'
import { ZoomInIcon, ZoomOutIcon } from 'lucide-react'
import { Link } from '@inertiajs/react'
import { ToolbarButton } from '@/ui/kit'
import { EditorHost } from '@/ui/editor/EditorHost'
import { EditorToolbar } from '@/ui/editor/EditorToolbar'
import { SaveController } from '../port/SaveController'
import { SaveIndicator } from '../shell/SaveIndicator'
import type { OfficeEditorProps } from '../pageProps'
import { later } from '@/ui/timers'
import { useIsPhone } from '@/ui/hooks/useMediaQuery'
import { createBytesPort, type BytesChange } from './bytesPort'
import { loadFonts } from './fonts'
import { useEngineSession } from '@/ui/hooks/useEngineSession'
import { EngineSession } from '@/ui/editor/engine/session'

type Extra = SaveController<Uint8Array, BytesChange>

const ZOOMS = [0.4, 0.5, 0.75, 1, 1.25, 1.5, 2]

async function start(editor: OfficeEditorProps): Promise<{ session: EngineSession; extra: Extra }> {
  const id = editor.file.id
  const port = createBytesPort(id)
  const bytes = await port.loadModel()
  const session = await EngineSession.open('document', editor.file.name, bytes, await loadFonts())
  const controller = new SaveController<Uint8Array, BytesChange>({
    port,
    revision: editor.revision,
    checkpointSeconds: editor.limits.checkpointSeconds,
    merge: (_, later) => later,
    scheduler: { later, now: () => Date.now() },
  })
  session.onRun = (_command, _params, outcome) => {
    if (outcome.changed) controller.change({ bytes: () => session.save('docx') })
  }
  return { session, extra: controller }
}

function Ready({ editor, session, controller }: { editor: OfficeEditorProps; session: EngineSession; controller: Extra }) {
  const status = useSyncExternalStore(controller.subscribe, controller.getStatus, controller.getStatus)
  const phone = useIsPhone()
  const [chosen, setZoom] = useState<number | null>(null)
  const zoom = chosen ?? (phone ? 0.4 : 1)
  const readOnly = editor.permission === 'view' || editor.readOnly !== null
  const state = useSyncExternalStore(session.subscribe, session.state)
  const view = useSyncExternalStore(session.subscribe, session.view)
  const step = (direction: number) => setZoom(ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, ZOOMS.indexOf(zoom) + direction))] ?? zoom)
  return (
    <div className="flex h-dvh flex-col bg-background text-foreground" data-testid="engine-editor">
      <header className="flex min-h-control items-center gap-3 border-b border-border px-3 py-1">
        <Link href="/files" className="text-sm text-muted-foreground hover:text-foreground">Files</Link>
        <h1 className="min-w-0 flex-1 truncate text-base font-semibold">{editor.file.name}</h1>
        <span className="text-xs text-muted-foreground">{state.words} words · {view.pages.length} pages</span>
        <SaveIndicator status={status} />
        <ToolbarButton label="Zoom out" icon={<ZoomOutIcon className="size-4" />} onClick={() => step(-1)} />
        <span className="w-10 text-center text-xs">{Math.round(zoom * 100)}%</span>
        <ToolbarButton label="Zoom in" icon={<ZoomInIcon className="size-4" />} onClick={() => step(1)} />
      </header>
      <EditorToolbar session={session} readOnly={readOnly} />
      <EditorHost session={session} zoom={zoom} readOnly={readOnly} label={editor.file.name} />
    </div>
  )
}

export default function EnginePage({ editor }: { editor: OfficeEditorProps }) {
  const load = useEngineSession(editor.file.id, () => start(editor))
  if (load.kind === 'loading') return <p role="status" className="p-6 text-sm text-muted-foreground">Loading the document engine…</p>
  if (load.kind === 'failed') return <p role="alert" className="p-6 text-sm text-destructive">{load.message}</p>
  return <Ready editor={editor} session={load.session} controller={load.extra} />
}
