import { Node as PmNode, type Schema } from 'prosemirror-model'
import type { DocNode, HeaderFooter } from '../wire'
import { liftUnknown } from './kept'

export function loadHeaderNode(schema: Schema, doc: DocNode): PmNode | null {
  try {
    const node = PmNode.fromJSON(schema, liftUnknown(schema, doc))
    node.check()
    return node
  } catch {
    return null
  }
}

export function pickHeader(headers: readonly HeaderFooter[], kind: HeaderFooter['kind'], pageIndex: number): HeaderFooter | undefined {
  const of = (variant: HeaderFooter['variant']) => headers.find((item) => item.kind === kind && item.variant === variant)
  if (pageIndex === 0 && of('first')) return of('first')
  if (pageIndex % 2 === 1 && of('even')) return of('even')
  return of('default')
}

export function variantFor(headers: readonly HeaderFooter[], pageIndex: number): HeaderFooter['variant'] {
  if (pageIndex === 0 && headers.some((item) => item.variant === 'first')) return 'first'
  if (pageIndex % 2 === 1 && headers.some((item) => item.variant === 'even')) return 'even'
  return 'default'
}
