import type { Dispatch } from 'react'
import { newId } from '../schema/units'
import { variantFor } from '../model/headerDoc'
import type { DocsEngine } from '../engine/DocsEngine'
import type { DocNode } from '../wire'
import type { UiAction } from '../uiState'

export function openHeaderFooter(engine: DocsEngine, dispatch: Dispatch<UiAction>, kind: 'header' | 'footer'): void {
  const variant = variantFor(engine.extras.getHeaders(), 0)
  engine.extras.ensure(kind, variant)
  dispatch({ type: 'hf', target: { kind, variant, page: 0 } })
}

function hasField(node: DocNode): boolean {
  return node.type === 'field' || (node.content ?? []).some(hasField)
}

export function insertPageNumber(engine: DocsEngine, dispatch: Dispatch<UiAction>): void {
  const variant = variantFor(engine.extras.getHeaders(), 0)
  const footer = engine.extras.ensure('footer', variant)
  if (!hasField(footer.doc)) {
    const paragraph: DocNode = { type: 'paragraph', attrs: { id: newId(), align: 'center' }, content: [{ type: 'field', attrs: { field: 'PAGE', text: '1' } }] }
    engine.extras.setDoc(footer.id, { type: 'doc', content: [paragraph, ...(footer.doc.content ?? []).filter((item) => item.content?.length)] })
  }
  dispatch({ type: 'hf', target: { kind: 'footer', variant, page: 0 } })
}
