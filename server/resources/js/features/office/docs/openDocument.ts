import type { OfficeSession } from '../session'
import { DocsEngine } from './engine/DocsEngine'
import { loadDocument } from './model/load'
import type { DocsChange, DocsModel } from './model'

export type Opened = { ok: true; engine: DocsEngine } | { ok: false; reason: string }

const opened = new WeakMap<object, Opened>()

export function mediaResolver(session: OfficeSession<DocsModel, DocsChange>): (src: string) => string {
  return (src) => (src.startsWith('media:') ? session.mediaUrl(src.slice('media:'.length)) : src)
}

export function openDocument(session: OfficeSession<DocsModel, DocsChange>, model: DocsModel, label: string, lang: string): Opened {
  const known = opened.get(session)
  if (known) return known
  const result = loadDocument(model, mediaResolver(session))
  if (!result.ok) {
    const failed: Opened = { ok: false, reason: result.reason }
    opened.set(session, failed)
    return failed
  }
  const engine: DocsEngine = new DocsEngine({
    loaded: result.loaded,
    readOnly: session.readOnly,
    label,
    lang,
    onChange: () => session.controller.change({ build: () => engine.model() }),
  })
  engine.extras.author = session.user.name
  const ready: Opened = { ok: true, engine }
  opened.set(session, ready)
  return ready
}
