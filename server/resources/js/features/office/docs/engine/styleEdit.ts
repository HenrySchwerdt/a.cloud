import type { Node as PmNode } from 'prosemirror-model'
import type { EditorState } from 'prosemirror-state'
import { currentTextStyle } from '../commands/textStyle'
import { selectionBlocks } from '../commands/paragraph'
import { asAlign, asIndent, asSpacing } from '../schema/attrGuards'
import type { StyleResolver } from '../schema/styles'
import type { DocDefaults, DocStyle, RunFormat } from '../wire'

function hasMark(state: EditorState, name: string): boolean {
  const type = state.schema.marks[name]
  if (!type) return false
  const marks = state.selection.empty ? (state.storedMarks ?? state.selection.$from.marks()) : state.selection.$from.marks()
  return Boolean(type.isInSet(marks))
}

function blockStyleId(block: PmNode | undefined): string {
  if (!block) return 'Normal'
  if (typeof block.attrs.styleId === 'string') return block.attrs.styleId
  return block.type.name === 'heading' ? `Heading${block.attrs.level}` : 'Normal'
}

export function styleFromSelection(state: EditorState, resolver: StyleResolver, styleId: string): DocStyle {
  const base = resolver.styleById(styleId)
  const block = selectionBlocks(state)[0]
  const text = currentTextStyle(state)
  const resolved = resolver.resolve(blockStyleId(block), block?.type.name === 'heading' ? Number(block.attrs.level) : null)
  const run: RunFormat = {
    fontFamily: text.fontFamily ?? resolved.run.fontFamily,
    fontSize: text.fontSize ?? resolved.run.fontSize,
    color: text.color ?? resolved.run.color,
    bold: hasMark(state, 'bold') || resolved.run.bold === true ? true : undefined,
    italic: hasMark(state, 'italic') || resolved.run.italic === true ? true : undefined,
  }
  const align = (block ? asAlign(block.attrs.align) : null) ?? resolved.align
  const spacing = { ...resolved.spacing, ...(block ? asSpacing(block.attrs.spacing) : null) }
  const indent = { ...resolved.indent, ...(block ? asIndent(block.attrs.indent) : null) }
  return {
    id: styleId,
    name: base?.name ?? styleId,
    kind: 'paragraph',
    basedOn: base?.basedOn ?? (styleId === 'Normal' ? null : 'Normal'),
    paragraph: { align, spacing, indent: Object.keys(indent).length > 0 ? indent : null },
    run,
  }
}

export function replaceStyle(styles: readonly DocStyle[], next: DocStyle): DocStyle[] {
  return styles.some((style) => style.id === next.id) ? styles.map((style) => (style.id === next.id ? next : style)) : [...styles, next]
}

export function defaultsFrom(defaults: DocDefaults, style: DocStyle): DocDefaults {
  return { ...defaults, fontFamily: style.run.fontFamily ?? defaults.fontFamily, fontSize: style.run.fontSize ?? defaults.fontSize, paragraph: { spacing: style.paragraph.spacing ?? defaults.paragraph.spacing } }
}
