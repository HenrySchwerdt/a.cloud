import type { Node as PmNode } from 'prosemirror-model'

export type TextStats = { words: number; characters: number; charactersWithoutSpaces: number }

const segmenter = new Intl.Segmenter(undefined, { granularity: 'word' })

export function countText(text: string): TextStats {
  let words = 0
  for (const part of segmenter.segment(text)) if (part.isWordLike) words += 1
  const flat = text.replaceAll('\n', '')
  return { words, characters: flat.length, charactersWithoutSpaces: flat.replaceAll(/\s/g, '').length }
}

export function countRange(doc: PmNode, from: number, to: number): TextStats {
  return countText(doc.textBetween(from, to, '\n', ' '))
}
