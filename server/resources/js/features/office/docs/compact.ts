import type { DocDefaults, DocNode, DocumentModel } from './wire'
import { DocsEngine } from './engine/DocsEngine'
import { loadDocument } from './model/load'
import { DEFAULT_PAGE } from './model/load'
import { toggle, setLink, markActive } from './commands/marks'
import { toggleList } from './commands/lists'
import { setStyle, STYLE_CHOICES } from './commands/styles'
import { insertText } from './commands/insert'
import { clearFormatting } from './commands/clear'
import type { ToolbarState } from './engine/toolbarState'
import styles from './docs.module.css'

export const COMPACT_DEFAULTS: DocDefaults = { fontFamily: 'Roboto', fontSize: 10.5, paragraph: { spacing: { before: 0, after: 4, line: 1.45, lineRule: 'auto' } } }

export type CompactOptions = { readOnly: boolean; label: string; lang: string; onChange: () => void }

export function createCompactEngine(doc: DocNode | null, options: CompactOptions): DocsEngine {
  const model: DocumentModel = {
    kind: 'document',
    doc: doc && doc.type === 'doc' && doc.content?.length ? doc : { type: 'doc', content: [{ type: 'paragraph' }] },
    styles: [],
    defaults: COMPACT_DEFAULTS,
    page: DEFAULT_PAGE,
    headers: [],
    comments: [],
    media: [],
  }
  const loaded = loadDocument(model, (src) => src)
  if (!loaded.ok) return createCompactEngine(null, options)
  return new DocsEngine({ loaded: loaded.loaded, readOnly: options.readOnly, label: options.label, lang: options.lang, compact: true, onChange: options.onChange })
}

export const compactSurface = styles.surface
export { toggle, setLink, markActive, toggleList, setStyle, STYLE_CHOICES, insertText, clearFormatting }
export type { DocsEngine, ToolbarState, DocNode }
