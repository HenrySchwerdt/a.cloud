import type { Command } from 'prosemirror-state'
import { asList } from '../schema/attrGuards'
import { selectionBlocks, updateBlocks } from '../commands/paragraph'
import { formatCounter } from '../schema/listMarkers'
import type { ListAttrs } from '../wire'

export type ListPreset = { id: string; kind: ListAttrs['kind']; format: string; text: string }

export const BULLET_PRESETS: readonly ListPreset[] = [
  { id: 'dot', kind: 'bullet', format: 'bullet', text: '•' },
  { id: 'ring', kind: 'bullet', format: 'bullet', text: '○' },
  { id: 'square', kind: 'bullet', format: 'bullet', text: '■' },
  { id: 'dash', kind: 'bullet', format: 'bullet', text: '–' },
  { id: 'arrow', kind: 'bullet', format: 'bullet', text: '➤' },
  { id: 'check', kind: 'bullet', format: 'bullet', text: '✓' },
]

export const NUMBER_PRESETS: readonly ListPreset[] = [
  { id: 'decimal-dot', kind: 'ordered', format: 'decimal', text: '%1.' },
  { id: 'decimal-paren', kind: 'ordered', format: 'decimal', text: '%1)' },
  { id: 'lower-letter', kind: 'ordered', format: 'lowerLetter', text: '%1.' },
  { id: 'upper-letter', kind: 'ordered', format: 'upperLetter', text: '%1.' },
  { id: 'lower-roman', kind: 'ordered', format: 'lowerRoman', text: '%1.' },
  { id: 'upper-roman', kind: 'ordered', format: 'upperRoman', text: '%1.' },
]

export function sampleMarker(preset: ListPreset, index: number): string {
  if (preset.kind === 'bullet') return preset.text
  return preset.text.replace('%1', formatCounter(preset.format, index + 1))
}

export function setListPreset(preset: ListPreset): Command {
  return updateBlocks((node) => {
    const current = asList(node.attrs.list)
    return { list: { numId: current && current.kind === preset.kind ? current.numId : null, level: current?.level ?? 0, kind: preset.kind, format: preset.format, text: preset.text } }
  })
}

export const restartNumbering: Command = (state, dispatch) => {
  const first = selectionBlocks(state)[0]
  const list = first ? asList(first.attrs.list) : null
  if (!first || !list || list.kind !== 'ordered') return false
  const { $from } = state.selection
  if ($from.depth < 1) return false
  const start = $from.index(0)
  const tr = state.tr
  state.doc.forEach((node, offset, index) => {
    if (index < start) return
    const attrs = asList(node.attrs.list)
    if (!attrs || attrs.kind !== 'ordered') return
    if (index > start && attrs.numId !== list.numId) return
    tr.setNodeMarkup(offset, undefined, { ...node.attrs, list: { ...attrs, numId: null } })
  })
  if (dispatch) dispatch(tr)
  return true
}
