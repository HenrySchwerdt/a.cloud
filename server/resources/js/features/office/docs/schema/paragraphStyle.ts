import { fontStack } from './fonts'
import { PX_PER_PT, pt } from './units'
import type { StyleResolver } from './styles'
import type { Align, Indent, ListAttrs, Spacing } from '../wire'

export type ParagraphAttrsValue = {
  id: string | null
  styleId: string | null
  align: Align | null
  indent: Indent | null
  spacing: Spacing | null
  list: ListAttrs | null
}

export const LIST_STEP_PT = 36
export const LIST_HANGING_PT = 18

function lineHeight(spacing: Spacing | null): string | null {
  if (!spacing || spacing.line === undefined) return null
  if (spacing.lineRule === 'exact' || spacing.lineRule === 'atLeast') return pt(spacing.line)
  return String(spacing.line)
}

export function paragraphCss(attrs: ParagraphAttrsValue, resolver: StyleResolver, level: number | null): string {
  const base = resolver.resolve(attrs.styleId, level)
  const run = base.run
  const spacing = { ...base.spacing, ...attrs.spacing }
  const indent = attrs.indent ?? base.indent
  const align = attrs.align ?? base.align
  const parts: string[] = []
  parts.push(`font-family:${fontStack(run.fontFamily ?? resolver.defaults.fontFamily)}`)
  parts.push(`font-size:${pt(run.fontSize ?? resolver.defaults.fontSize)}`)
  if (run.bold) parts.push('font-weight:700')
  if (run.italic) parts.push('font-style:italic')
  if (run.color) parts.push(`color:${run.color}`)
  if (align) parts.push(`text-align:${align}`)
  const line = lineHeight(spacing)
  if (line) parts.push(`line-height:${line}`)
  if (spacing.before) parts.push(`margin-top:${pt(spacing.before)}`)
  if (spacing.after) parts.push(`margin-bottom:${pt(spacing.after)}`)
  const left = attrs.list ? (indent?.left ?? (attrs.list.level + 1) * LIST_STEP_PT) : (indent?.left ?? 0)
  if (left) parts.push(`padding-left:${pt(left)}`)
  if (indent?.right) parts.push(`padding-right:${pt(indent.right)}`)
  const first = attrs.list ? -(indent?.hanging ?? LIST_HANGING_PT) : indent?.hanging ? -indent.hanging : (indent?.firstLine ?? 0)
  if (first) parts.push(`text-indent:${pt(first)}`)
  return parts.join(';')
}

export const pxOf = (points: number): number => points * PX_PER_PT
