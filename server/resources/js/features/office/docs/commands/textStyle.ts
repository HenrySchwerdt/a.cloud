import type { Mark, MarkType, Node as PmNode } from 'prosemirror-model'
import { TextSelection, type Command, type EditorState, type Transaction } from 'prosemirror-state'

export type TextStylePatch = { color?: string | null; fontFamily?: string | null; fontSize?: number | null }

type TextStyleAttrs = { color: string | null; fontFamily: string | null; fontSize: number | null }

function attrsOf(mark: Mark | undefined): TextStyleAttrs {
  return {
    color: typeof mark?.attrs.color === 'string' ? mark.attrs.color : null,
    fontFamily: typeof mark?.attrs.fontFamily === 'string' ? mark.attrs.fontFamily : null,
    fontSize: typeof mark?.attrs.fontSize === 'number' ? mark.attrs.fontSize : null,
  }
}

function merged(current: TextStyleAttrs, patch: TextStylePatch): TextStyleAttrs {
  return {
    color: patch.color === undefined ? current.color : patch.color,
    fontFamily: patch.fontFamily === undefined ? current.fontFamily : patch.fontFamily,
    fontSize: patch.fontSize === undefined ? current.fontSize : patch.fontSize,
  }
}

const isEmpty = (attrs: TextStyleAttrs): boolean => attrs.color === null && attrs.fontFamily === null && attrs.fontSize === null

function applyToRange(tr: Transaction, type: MarkType, from: number, to: number, node: PmNode, patch: TextStylePatch): void {
  const current = attrsOf(node.marks.find((mark) => mark.type === type))
  const next = merged(current, patch)
  tr.removeMark(from, to, type)
  if (!isEmpty(next)) tr.addMark(from, to, type.create(next))
}

export function setTextStyle(patch: TextStylePatch): Command {
  return (state, dispatch) => {
    const type = state.schema.marks.textStyle
    if (!type) return false
    const { empty, ranges, $from } = state.selection
    if (empty) {
      if (dispatch) {
        const current = attrsOf((state.storedMarks ?? $from.marks()).find((mark) => mark.type === type))
        const next = merged(current, patch)
        const others = (state.storedMarks ?? $from.marks()).filter((mark) => mark.type !== type)
        dispatch(state.tr.setStoredMarks(isEmpty(next) ? others : [...others, type.create(next)]))
      }
      return true
    }
    if (dispatch) {
      const tr = state.tr
      for (const range of ranges) {
        state.doc.nodesBetween(range.$from.pos, range.$to.pos, (node, pos) => {
          if (!node.isText) return
          applyToRange(tr, type, Math.max(pos, range.$from.pos), Math.min(pos + node.nodeSize, range.$to.pos), node, patch)
        })
      }
      dispatch(tr.scrollIntoView())
    }
    return true
  }
}

export function currentTextStyle(state: EditorState): TextStyleAttrs {
  const type = state.schema.marks.textStyle
  if (!type) return { color: null, fontFamily: null, fontSize: null }
  const { $from, empty, from, to } = state.selection
  if (empty || state.selection instanceof TextSelection === false) return attrsOf((state.storedMarks ?? $from.marks()).find((mark) => mark.type === type))
  let found: Mark | undefined
  state.doc.nodesBetween(from, to, (node) => {
    if (found || !node.isText) return
    found = node.marks.find((mark) => mark.type === type)
  })
  return attrsOf(found)
}
