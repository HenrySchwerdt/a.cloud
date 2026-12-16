import type { Mark } from 'prosemirror-model'
import { Plugin, PluginKey, type Command, type EditorState } from 'prosemirror-state'
import { selectionBlocks } from '../commands/paragraph'

const PAINTED = new Set(['bold', 'italic', 'underline', 'strike', 'superscript', 'subscript', 'textStyle', 'highlight'])

export type Captured = { marks: readonly Mark[]; align: unknown; spacing: unknown; indent: unknown; styleId: unknown; level: number | null }

export const paintKey = new PluginKey<Captured | null>('paintFormat')

export function isPainting(state: EditorState): boolean {
  return Boolean(paintKey.getState(state))
}

export function capture(state: EditorState): Captured {
  const { $from, empty } = state.selection
  const marks = (empty ? (state.storedMarks ?? $from.marks()) : $from.marks()).filter((mark) => PAINTED.has(mark.type.name))
  const block = selectionBlocks(state)[0]
  return { marks, align: block?.attrs.align ?? null, spacing: block?.attrs.spacing ?? null, indent: block?.attrs.indent ?? null, styleId: block?.attrs.styleId ?? null, level: block?.type.name === 'heading' ? Number(block.attrs.level) : null }
}

export const togglePaintFormat: Command = (state, dispatch) => {
  if (dispatch) dispatch(state.tr.setMeta(paintKey, isPainting(state) ? { clear: true } : { capture: capture(state) }))
  return true
}

type Meta = { clear: true } | { capture: Captured }

export const paintFormat = new Plugin<Captured | null>({
  key: paintKey,
  state: {
    init: () => null,
    apply: (tr, value) => {
      const meta: Meta | undefined = tr.getMeta(paintKey)
      if (!meta) return value
      return 'capture' in meta ? meta.capture : null
    },
  },
  appendTransaction(transactions, _old, state) {
    const paint = paintKey.getState(state)
    if (!paint || transactions.some((tr) => tr.getMeta(paintKey))) return null
    if (state.selection.empty || !transactions.some((tr) => tr.selectionSet) || transactions.some((tr) => tr.docChanged)) return null
    const { from, to } = state.selection
    const tr = state.tr
    for (const type of Object.values(state.schema.marks)) if (PAINTED.has(type.name)) tr.removeMark(from, to, type)
    for (const mark of paint.marks) tr.addMark(from, to, mark)
    state.doc.nodesBetween(from, to, (node, pos) => {
      if (node.type.name !== 'paragraph' && node.type.name !== 'heading') return true
      const heading = state.schema.nodes.heading
      const paragraph = state.schema.nodes.paragraph
      const type = paint.level !== null ? heading : paragraph
      if (!type) return false
      tr.setNodeMarkup(pos, type, { ...node.attrs, align: paint.align, spacing: paint.spacing, indent: paint.indent, styleId: paint.styleId, level: paint.level ?? 1 })
      return false
    })
    return tr.setMeta(paintKey, { clear: true })
  },
})
