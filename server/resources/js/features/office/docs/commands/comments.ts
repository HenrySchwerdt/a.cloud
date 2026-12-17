import type { Node as PmNode } from 'prosemirror-model'
import type { Command } from 'prosemirror-state'
import type { DocComment } from '../wire'

export type CommentRange = { from: number; to: number }

function anchorOf(node: PmNode): { id: string; edge: 'start' | 'end' } | null {
  const id = node.attrs.commentId
  if (typeof id !== 'string' || id === '') return null
  if (node.type.name === 'commentAnchor') return { id, edge: node.attrs.edge === 'end' ? 'end' : 'start' }
  if (node.type.name === 'opaqueInline' && node.attrs.label === 'commentRangeStart') return { id, edge: 'start' }
  if (node.type.name === 'opaqueInline' && node.attrs.label === 'commentRangeEnd') return { id, edge: 'end' }
  return null
}

export function commentRanges(doc: PmNode): Map<string, CommentRange> {
  const starts = new Map<string, number>()
  const out = new Map<string, CommentRange>()
  doc.descendants((node, pos) => {
    const anchor = anchorOf(node)
    if (!anchor) return true
    if (anchor.edge === 'start') starts.set(anchor.id, pos + node.nodeSize)
    else {
      const from = starts.get(anchor.id)
      if (from !== undefined) out.set(anchor.id, { from, to: Math.max(from, pos) })
    }
    return false
  })
  return out
}

function wordAround(doc: PmNode, pos: number): CommentRange {
  const $pos = doc.resolve(pos)
  const text = $pos.parent.textBetween(0, $pos.parent.content.size, undefined, '\uFFFC')
  const at = $pos.parentOffset
  const isWord = (char: string | undefined) => char !== undefined && /[\p{L}\p{N}_]/u.test(char)
  let start = at
  let end = at
  while (start > 0 && isWord(text[start - 1])) start -= 1
  while (end < text.length && isWord(text[end])) end += 1
  const base = $pos.start()
  return { from: base + start, to: base + end }
}

export function commentTarget(doc: PmNode, from: number, to: number): CommentRange {
  return from === to ? wordAround(doc, from) : { from, to }
}

export function addCommentAnchors(id: string, target: CommentRange): Command {
  return (state, dispatch) => {
    const anchor = state.schema.nodes.commentAnchor
    if (!anchor) return false
    if (dispatch) {
      const tr = state.tr
      tr.insert(target.to, anchor.create({ commentId: id, edge: 'end' }))
      tr.insert(target.from, anchor.create({ commentId: id, edge: 'start' }))
      dispatch(tr.scrollIntoView())
    }
    return true
  }
}

export function removeCommentAnchors(ids: ReadonlySet<string>): Command {
  return (state, dispatch) => {
    const spans: CommentRange[] = []
    state.doc.descendants((node, pos) => {
      const anchor = anchorOf(node)
      if (anchor && ids.has(anchor.id)) spans.push({ from: pos, to: pos + node.nodeSize })
      else if (node.type.name === 'opaqueInline' && node.attrs.label === 'commentReference' && ids.has(String(node.attrs.commentId))) spans.push({ from: pos, to: pos + node.nodeSize })
      return true
    })
    if (spans.length === 0) return false
    if (dispatch) {
      const tr = state.tr
      for (const span of spans.reverse()) tr.delete(span.from, span.to)
      dispatch(tr)
    }
    return true
  }
}

function isComment(value: unknown): value is DocComment {
  return typeof value === 'object' && value !== null && 'id' in value && typeof value.id === 'string'
}

const checked = new WeakMap<object, DocComment[]>()

const NONE: DocComment[] = []

export function docComments(doc: PmNode): DocComment[] {
  const value: unknown = doc.attrs.comments
  if (!Array.isArray(value)) return NONE
  const known = checked.get(value)
  if (known) return known
  const list = value.filter(isComment)
  checked.set(value, list)
  return list
}
