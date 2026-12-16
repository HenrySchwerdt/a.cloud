import type { Node as PmNode } from 'prosemirror-model'
import type { Command, EditorState, Transaction } from 'prosemirror-state'
import { asIndent, asSpacing } from '../schema/attrGuards'
import { LIST_STEP_PT } from '../schema/paragraphStyle'
import type { Align, Indent, Spacing } from '../wire'

const TEXT_BLOCKS = new Set(['paragraph', 'heading'])

export function eachTextBlock(state: EditorState, visit: (node: PmNode, pos: number) => void): void {
  const { from, to } = state.selection
  state.doc.nodesBetween(from, to, (node, pos) => {
    if (TEXT_BLOCKS.has(node.type.name)) {
      visit(node, pos)
      return false
    }
    return true
  })
}

export function updateBlocks(update: (node: PmNode) => Record<string, unknown> | null): Command {
  return (state, dispatch) => {
    const tr = state.tr
    let changed = false
    eachTextBlock(state, (node, pos) => {
      const patch = update(node)
      if (!patch) return
      tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...patch })
      changed = true
    })
    if (changed && dispatch) dispatch(tr.scrollIntoView())
    return changed
  }
}

export const setAlign = (align: Align | null): Command => updateBlocks(() => ({ align }))

export function setLineSpacing(line: number): Command {
  return updateBlocks((node) => ({ spacing: { ...asSpacing(node.attrs.spacing), line, lineRule: 'auto' } satisfies Spacing }))
}

export function changeIndent(direction: 1 | -1): Command {
  return updateBlocks((node) => {
    const indent: Indent = asIndent(node.attrs.indent) ?? {}
    const left = Math.max(0, (indent.left ?? 0) + direction * LIST_STEP_PT)
    return { indent: { ...indent, left: left === 0 ? undefined : left } }
  })
}

export function setIndent(indent: Indent): Command {
  return updateBlocks(() => ({ indent: { left: indent.left || undefined, right: indent.right || undefined, firstLine: indent.firstLine || undefined, hanging: indent.hanging || undefined } }))
}

export function paragraphIndent(node: PmNode): Indent {
  return asIndent(node.attrs.indent) ?? {}
}

export function selectionBlocks(state: EditorState): PmNode[] {
  const blocks: PmNode[] = []
  eachTextBlock(state, (node) => blocks.push(node))
  return blocks
}

export type Dispatch = (tr: Transaction) => void
