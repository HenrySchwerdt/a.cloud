import { useReducer, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { useHotkeys } from '@/ui/hooks/useHotkeys'
import { useScrollBox } from '@/ui/hooks/useScrollBox'
import { useEditorControllers } from '@/ui/hooks/useEditorControllers'
import { useIsPhone } from '@/ui/hooks/useMediaQuery'
import { isApplePlatform } from '@/ui/hooks/platform'
import type { EditorAdapter } from './adapter'
import { EditorContextMenu } from './chrome/EditorContextMenu'
import { EditorMenuBar } from './chrome/EditorMenuBar'
import { EditorPalette } from './chrome/EditorPalette'
import { EditorToolbar } from './chrome/EditorToolbar'
import { StatusBar } from './chrome/StatusBar'
import type { EngineSession } from './engine/session'
import { isPaletteKey } from './input/keyboard'
import type { EditorLabels } from './labels'
import type { Runner } from './model/commandModel'
import { runCommand } from './model/run'
import { PX_PER_PT, layoutPages, pageAtOffset } from './viewport/layout'
import { PageViewport } from './viewport/PageViewport'
import type { RemoteMark } from './viewport/types'

export type EditorHostProps = {
  session: EngineSession
  adapter: EditorAdapter
  readOnly: boolean
  label: string
  labels: EditorLabels
  actions?: ReactNode
  statusExtra?: ReactNode
  remotes?: readonly RemoteMark[]
}

type UiState = { zoom: number | null; palette: boolean; panel: string | null }

function merge(state: UiState, change: Partial<UiState>): UiState {
  return { ...state, ...change }
}

function Editor({ session, adapter, readOnly, label, labels, actions, statusExtra, remotes = [] }: EditorHostProps) {
  const apple = isApplePlatform()
  const phone = useIsPhone()
  const { format, input, pointer, painter } = useEditorControllers(session, adapter.queries, readOnly, apple)
  const formatState = useSyncExternalStore(format.subscribe, format.get)
  const view = useSyncExternalStore(session.subscribe, session.view)
  const state = useSyncExternalStore(session.subscribe, session.state)
  const scroller = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const box = useScrollBox(scroller)
  const [ui, patch] = useReducer(merge, { zoom: null, palette: false, panel: null })
  const setZoom = (zoom: number) => patch({ zoom })
  const setPalette = (palette: boolean) => patch({ palette })
  const setPanel = (panel: string | null) => patch({ panel })
  const { palette, panel } = ui
  const zoom = ui.zoom ?? (phone ? adapter.zoom.phone : adapter.zoom.initial)
  useHotkeys((event) => {
    if (isPaletteKey(event)) {
      event.preventDefault()
      setPalette(true)
    }
  })
  const runner: Runner = { run: (id, params) => runCommand(session, id, params), readOnly, format: formatState, adapter, openPanel: setPanel }
  const css = PX_PER_PT * zoom
  const layout = layoutPages(view.pages, css, box.width)
  const page = pageAtOffset(layout, box.top + box.height / 3) + 1
  const context = { session, readOnly, format: formatState, viewport: { zoom, css, box, page } }
  return (
    <div className="flex h-full min-h-0 flex-col bg-background text-foreground" data-testid="engine-editor">
      <EditorMenuBar session={session} runner={runner} labels={labels} apple={apple} onPalette={() => setPalette(true)} />
      <EditorToolbar session={session} runner={runner} labels={labels} apple={apple} extra={<><span className="flex-1" />{adapter.ToolbarExtra ? <adapter.ToolbarExtra {...context} /> : null}{actions}</>} />
      {adapter.Header ? <adapter.Header {...context} /> : null}
      <div className="flex min-h-0 flex-1">
        {adapter.Rail ? <adapter.Rail {...context} /> : null}
        {adapter.Canvas ? (
          <div data-testid="engine-canvas" aria-label={labels.context} className="flex min-w-0 flex-1 flex-col">
            <adapter.Canvas {...context} />
          </div>
        ) : (
          <EditorContextMenu session={session} runner={runner} input={input} apple={apple}>
            <div ref={scroller} data-testid="engine-pages" aria-label={labels.context} className="min-w-0 flex-1 overflow-auto bg-muted/40">
              <PageViewport session={session} scroller={scroller} inputRef={inputRef} box={box} zoom={zoom} readOnly={readOnly} label={label} painter={painter} input={input} pointer={pointer} remotes={remotes} onPalette={() => setPalette(true)} />
            </div>
          </EditorContextMenu>
        )}
        {panel && adapter.Panel ? <adapter.Panel {...context} panel={panel} onClose={() => { setPanel(null); inputRef.current?.focus() }} /> : null}
      </div>
      <StatusBar labels={labels} page={page} pages={view.pages.length} words={state.words} zoom={zoom} min={adapter.zoom.min} max={adapter.zoom.max} steps={adapter.zoom.steps} onZoom={setZoom} extra={statusExtra} />
      <EditorPalette session={session} runner={runner} labels={labels} apple={apple} open={palette} onOpenChange={(next) => { setPalette(next); if (!next) inputRef.current?.focus() }} />
    </div>
  )
}

export function EditorHost(props: EditorHostProps) {
  return <Editor key={props.readOnly ? 'view' : 'edit'} {...props} />
}
