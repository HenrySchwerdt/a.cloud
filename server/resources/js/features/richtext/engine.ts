import { DocsEngine, loadDocument } from '@/features/office'
import type { JsonValue } from '@/types/api'
import { richNodes, readItems } from './nodes'
import type { RichContext } from './context'
import { TriggerStore, triggerPlugin } from './trigger'
import { commentPlugin, headingPos, refreshToc, tocPlugin, type CommentAnchor } from './plugins'
import { expandToggle, linkNavigation } from './links'
import { codeHighlight } from './code/plugin'

export { readItems }

export type RichOptions = {
  model: JsonValue
  label: string
  lang: string
  readOnly: boolean
  context: Omit<RichContext, 'lang' | 'readOnly'>
  onAnchor: (id: number) => void
  onChange: () => void
  onNavigate: (href: string) => void
}

export type RichEngine = { engine: DocsEngine; triggers: TriggerStore; snapshot: () => JsonValue; setAnchors: (anchors: readonly CommentAnchor[]) => void }

export function createRichEngine(options: RichOptions): RichEngine | null {
  const loaded = loadDocument(JSON.parse(JSON.stringify(options.model)), (src) => src, richNodes({ ...options.context, lang: options.lang, readOnly: options.readOnly }))
  if (!loaded.ok) return null
  const triggers = new TriggerStore()
  const anchors: { list: readonly CommentAnchor[] } = { list: [] }
  let ready = false
  const holder: { engine: DocsEngine | null } = { engine: null }
  const scroll = (ordinal: number) => {
    const view = holder.engine?.getView()
    const pos = view ? headingPos(view.state.doc, ordinal) : null
    const dom = view && pos !== null ? view.nodeDOM(pos) : null
    if (dom instanceof HTMLElement) dom.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const engine = new DocsEngine({
    loaded: loaded.loaded,
    readOnly: options.readOnly,
    label: options.label,
    lang: options.lang,
    paginate: false,
    onChange: () => {
      if (ready) options.onChange()
    },
    plugins: [triggerPlugin(triggers), tocPlugin(scroll), commentPlugin(() => anchors.list, options.onAnchor), linkNavigation(options.onNavigate), expandToggle(), codeHighlight(() => holder.engine?.getView() ?? null)],
  })
  holder.engine = engine
  engine.exec(refreshToc)
  ready = true
  const setAnchors = (list: readonly CommentAnchor[]) => {
    anchors.list = list
    const view = engine.getView()
    if (view) view.dispatch(view.state.tr.setMeta('comments', true).setMeta('addToHistory', false))
  }
  const snapshot = (): JsonValue => JSON.parse(JSON.stringify(engine.model()))
  return { engine, triggers, setAnchors, snapshot }
}
