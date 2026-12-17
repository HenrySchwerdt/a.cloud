import type { Node as PmNode } from 'prosemirror-model'

export type Match = { from: number; to: number }

type Piece = { text: string; start: number }

function escapePattern(query: string): string {
  return query.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function textblockPieces(block: PmNode, blockStart: number): Piece[] {
  const pieces: Piece[] = []
  block.forEach((child, offset) => {
    const start = blockStart + 1 + offset
    pieces.push({ text: child.isText ? (child.text ?? '') : '￼'.repeat(child.nodeSize), start })
  })
  return pieces
}

function toPosition(pieces: readonly Piece[], index: number): number {
  let consumed = 0
  for (const piece of pieces) {
    if (index <= consumed + piece.text.length) return piece.start + (index - consumed)
    consumed += piece.text.length
  }
  const last = pieces[pieces.length - 1]
  return last ? last.start + last.text.length : 0
}

export function findMatches(doc: PmNode, query: string, matchCase: boolean, wholeWord = false): Match[] {
  if (query.length === 0) return []
  const body = escapePattern(query)
  const pattern = new RegExp(wholeWord ? `(?<![\\p{L}\\p{N}_])${body}(?![\\p{L}\\p{N}_])` : body, matchCase ? 'gu' : 'giu')
  const matches: Match[] = []
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true
    const pieces = textblockPieces(node, pos)
    const text = pieces.map((piece) => piece.text).join('')
    pattern.lastIndex = 0
    for (let hit = pattern.exec(text); hit; hit = pattern.exec(text)) {
      matches.push({ from: toPosition(pieces, hit.index), to: toPosition(pieces, hit.index + hit[0].length) })
      if (hit[0].length === 0) pattern.lastIndex += 1
    }
    return false
  })
  return matches
}

export function currentIndex(matches: readonly Match[], from: number): number {
  const index = matches.findIndex((match) => match.from >= from)
  return index === -1 ? 0 : index
}
