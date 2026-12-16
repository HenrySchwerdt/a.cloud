import type { Node as PmNode } from 'prosemirror-model'

export function usedFonts(doc: PmNode): string[] {
  const used = new Set<string>()
  doc.descendants((node) => {
    for (const mark of node.marks) if (mark.type.name === 'textStyle' && typeof mark.attrs.fontFamily === 'string') used.add(mark.attrs.fontFamily)
    return true
  })
  return [...used]
}
