import type { NodeType } from 'prosemirror-model'
import type { Command, EditorState } from 'prosemirror-state'
import type { StyleResolver } from '../schema/styles'
import { selectionBlocks } from './paragraph'

export type NamedStyle = { id: string; level: number | null }

export const STYLE_CHOICES: readonly { command: string; style: NamedStyle }[] = [
  { command: 'styleNormal', style: { id: 'Normal', level: null } },
  { command: 'styleTitle', style: { id: 'Title', level: null } },
  { command: 'styleSubtitle', style: { id: 'Subtitle', level: null } },
  { command: 'styleH1', style: { id: 'Heading1', level: 1 } },
  { command: 'styleH2', style: { id: 'Heading2', level: 2 } },
  { command: 'styleH3', style: { id: 'Heading3', level: 3 } },
]

function typeFor(state: EditorState, level: number | null): NodeType | undefined {
  return level === null ? state.schema.nodes.paragraph : state.schema.nodes.heading
}

export function setStyle(style: NamedStyle, resolver: StyleResolver): Command {
  return (state, dispatch) => {
    const known = resolver.styleNamed(style.id)
    const styleId = known?.id ?? style.id
    const tr = state.tr
    let changed = false
    const { from, to } = state.selection
    state.doc.nodesBetween(from, to, (node, pos) => {
      if (node.type.name !== 'paragraph' && node.type.name !== 'heading') return true
      const type = typeFor(state, style.level)
      if (!type) return false
      tr.setNodeMarkup(pos, type, { ...node.attrs, styleId: style.id === 'Normal' ? null : styleId, level: style.level ?? 1, spacing: null })
      changed = true
      return false
    })
    if (changed && dispatch) dispatch(tr.scrollIntoView())
    return changed
  }
}

export function currentStyle(state: EditorState): NamedStyle {
  const first = selectionBlocks(state)[0]
  if (!first) return { id: 'Normal', level: null }
  if (first.type.name === 'heading') return { id: typeof first.attrs.styleId === 'string' ? first.attrs.styleId : `Heading${first.attrs.level}`, level: Number(first.attrs.level) || 1 }
  return { id: typeof first.attrs.styleId === 'string' ? first.attrs.styleId : 'Normal', level: null }
}
