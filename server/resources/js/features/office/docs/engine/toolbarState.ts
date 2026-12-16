import { undoDepth, redoDepth } from 'prosemirror-history'
import { CellSelection } from 'prosemirror-tables'
import type { Node as PmNode } from 'prosemirror-model'
import type { EditorState } from 'prosemirror-state'
import { currentStyle, type NamedStyle } from '../commands/styles'
import { currentTextStyle } from '../commands/textStyle'
import { listKindOf, type ListKind } from '../commands/lists'
import { markActive } from '../commands/marks'
import { selectionBlocks } from '../commands/paragraph'
import { asAlign, asList } from '../schema/attrGuards'
import type { StyleResolver } from '../schema/styles'
import type { Align, Indent } from '../wire'
import { asIndent, asSpacing } from '../schema/attrGuards'
import { tableAt } from '../table/tableOps'
import { isPainting } from '../plugins/paintFormat'
import { LIST_HANGING_PT, LIST_STEP_PT } from '../schema/paragraphStyle'

export type ToolbarState = {
  bold: boolean
  italic: boolean
  underline: boolean
  strike: boolean
  superscript: boolean
  subscript: boolean
  link: string | null
  fontFamily: string
  fontSize: number
  color: string | null
  highlight: string | null
  style: NamedStyle
  align: Align
  list: ListKind | null
  canUndo: boolean
  canRedo: boolean
  hasSelection: boolean
  inTable: boolean
  linkOrSelection: boolean
  indent: Indent
  cells: number
  lineSpacing: number
  painting: boolean
}

function linkAt(state: EditorState): string | null {
  const type = state.schema.marks.link
  if (!type) return null
  const { $from, from, to, empty } = state.selection
  const mark = empty ? type.isInSet($from.marks()) : state.doc.rangeHasMark(from, to, type) ? state.doc.resolve(from + 1).marks().find((candidate) => candidate.type === type) : undefined
  return typeof mark?.attrs.href === 'string' ? mark.attrs.href : null
}

function highlightAt(state: EditorState): string | null {
  const type = state.schema.marks.highlight
  if (!type) return null
  const marks = state.selection.empty ? (state.storedMarks ?? state.selection.$from.marks()) : state.selection.$from.marks()
  const mark = marks.find((candidate) => candidate.type === type)
  return typeof mark?.attrs.color === 'string' ? mark.attrs.color : null
}

function lineSpacingOf(block: PmNode | undefined, inherited: number | undefined): number {
  const own = block ? asSpacing(block.attrs.spacing) : null
  return own?.line ?? inherited ?? 1
}

function paragraphIndent(block: PmNode | undefined, list: ReturnType<typeof asList>): Indent {
  const own = block ? (asIndent(block.attrs.indent) ?? {}) : {}
  if (!list) return { left: own.left ?? 0, right: own.right ?? 0, firstLine: own.firstLine, hanging: own.hanging }
  return { left: own.left ?? (list.level + 1) * LIST_STEP_PT, right: own.right ?? 0, hanging: own.hanging ?? LIST_HANGING_PT }
}

export function computeToolbarState(state: EditorState, resolver: StyleResolver): ToolbarState {
  const marks = state.schema.marks
  const active = (name: string) => (marks[name] ? markActive(state, marks[name]) : false)
  const first = selectionBlocks(state)[0]
  const style = currentStyle(state)
  const base = resolver.resolve(first && typeof first.attrs.styleId === 'string' ? first.attrs.styleId : null, style.level)
  const text = currentTextStyle(state)
  const listAttrs = first ? asList(first.attrs.list) : null
  return {
    bold: active('bold') || base.run.bold === true,
    italic: active('italic') || base.run.italic === true,
    underline: active('underline'),
    strike: active('strike'),
    superscript: active('superscript'),
    subscript: active('subscript'),
    link: linkAt(state),
    fontFamily: text.fontFamily ?? base.run.fontFamily ?? resolver.defaults.fontFamily,
    fontSize: text.fontSize ?? base.run.fontSize ?? resolver.defaults.fontSize,
    color: text.color,
    highlight: highlightAt(state),
    style,
    align: (first ? asAlign(first.attrs.align) : null) ?? base.align ?? 'left',
    list: listKindOf(listAttrs),
    canUndo: undoDepth(state) > 0,
    canRedo: redoDepth(state) > 0,
    hasSelection: !state.selection.empty,
    inTable: tableAt(state) !== null,
    linkOrSelection: linkAt(state) !== null || !state.selection.empty,
    indent: paragraphIndent(first, listAttrs),
    cells: state.selection instanceof CellSelection ? state.selection.ranges.length : 0,
    lineSpacing: lineSpacingOf(first, base.spacing?.line),
    painting: isPainting(state),
  }
}

export function sameToolbar(a: ToolbarState, b: ToolbarState): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}
