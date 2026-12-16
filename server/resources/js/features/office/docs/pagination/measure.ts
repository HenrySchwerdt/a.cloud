import type { Node as PmNode } from 'prosemirror-model'
import type { EditorView } from 'prosemirror-view'
import type { BlockMetric, Line } from './paginate'

export type Gap = { pos: number; height: number }

export type Probe = { x: number; y: number }

export type Measured = {
  metrics: BlockMetric[]
  offsets: number[]
  nodes: PmNode[]
  probes: Map<number, readonly Probe[]>
}

const TEXT_BLOCKS = new Set(['paragraph', 'heading'])

function shiftAt(gaps: readonly Gap[], pos: number): number {
  let sum = 0
  for (const gap of gaps) {
    if (gap.pos > pos) break
    sum += gap.height
  }
  return sum
}

function shiftInside(gaps: readonly Gap[], from: number, to: number): number {
  let sum = 0
  for (const gap of gaps) {
    if (gap.pos <= from) continue
    if (gap.pos >= to) break
    sum += gap.height
  }
  return sum
}

type Fragment = { top: number; bottom: number; left: number }

function collectFragments(dom: HTMLElement, gapRects: { top: number; height: number }[]): Fragment[] {
  const owner = dom.ownerDocument
  const range = owner.createRange()
  const walker = owner.createTreeWalker(dom, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
  const fragments: Fragment[] = []
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node instanceof Text) {
      range.selectNodeContents(node)
      for (const rect of range.getClientRects()) if (rect.height > 0) fragments.push({ top: rect.top, bottom: rect.bottom, left: rect.left })
    } else if (node instanceof HTMLElement) {
      if (node.dataset.gap !== undefined) {
        const rect = node.getBoundingClientRect()
        gapRects.push({ top: rect.top, height: rect.height })
      } else if (node.tagName === 'IMG' || node.tagName === 'BR') {
        const rect = node.getBoundingClientRect()
        if (rect.height > 0) fragments.push({ top: rect.top, bottom: rect.bottom, left: rect.left })
      }
    }
  }
  return fragments
}

type Cluster = { top: number; bottom: number; left: number }

function cluster(fragments: Fragment[]): Cluster[] {
  const sorted = [...fragments].sort((a, b) => a.top - b.top || a.left - b.left)
  const lines: Cluster[] = []
  for (const fragment of sorted) {
    const last = lines[lines.length - 1]
    const height = fragment.bottom - fragment.top
    if (last && fragment.top < last.bottom - height * 0.4) {
      last.top = Math.min(last.top, fragment.top)
      last.bottom = Math.max(last.bottom, fragment.bottom)
      last.left = Math.min(last.left, fragment.left)
    } else lines.push({ ...fragment })
  }
  return lines
}

type GapRect = { top: number; height: number }

function toNaturalY(screenY: number, blockScreenTop: number, naturalTop: number, gaps: readonly GapRect[], scale: number): number {
  const displaced = gaps.filter((gap) => gap.top <= screenY).reduce((sum, gap) => sum + gap.height, 0)
  return naturalTop + (screenY - blockScreenTop - displaced) / scale
}

function halfLeading(clusters: readonly Cluster[], gaps: readonly GapRect[], scale: number): number {
  const samples: number[] = []
  for (let index = 1; index < clusters.length; index += 1) {
    const previous = clusters[index - 1]
    const line = clusters[index]
    if (!previous || !line) continue
    const separated = gaps.some((gap) => gap.top > previous.bottom - 1 && gap.top <= line.top + 1)
    if (!separated) samples.push(Math.max(0, line.top - previous.bottom) / 2 / scale)
  }
  samples.sort((a, b) => a - b)
  return samples[Math.floor(samples.length / 2)] ?? 0
}

function textLines(dom: HTMLElement, scale: number, natural: { top: number; bottom: number }): { lines: Line[]; probes: Probe[] } {
  const gaps: GapRect[] = []
  const clusters = cluster(collectFragments(dom, gaps))
  if (clusters.length === 0) return { lines: [{ top: natural.top, bottom: natural.bottom }], probes: [] }
  const blockScreenTop = dom.getBoundingClientRect().top
  const leading = halfLeading(clusters, gaps, scale)
  const tops = clusters.map((line, index) => (index === 0 ? natural.top : toNaturalY(line.top, blockScreenTop, natural.top, gaps, scale) - leading))
  const lines = tops.map((top, index) => ({ top, bottom: tops[index + 1] ?? natural.bottom }))
  const probes = clusters.map((line) => ({ x: line.left + 0.5, y: (line.top + line.bottom) / 2 }))
  return { lines, probes }
}

function rowLines(dom: HTMLElement, scale: number, natural: { top: number; bottom: number }): Line[] {
  const rows: number[] = []
  const gaps: GapRect[] = []
  const visit = (element: Element) => {
    for (const child of element.children) {
      if (!(child instanceof HTMLElement)) continue
      if (child.tagName === 'TR') {
        const rect = child.getBoundingClientRect()
        if (child.dataset.gap !== undefined) gaps.push({ top: rect.top, height: rect.height })
        else rows.push(rect.top)
      } else visit(child)
    }
  }
  visit(dom)
  const blockScreenTop = dom.getBoundingClientRect().top
  const tops = rows.map((screenTop, index) => (index === 0 ? natural.top : toNaturalY(screenTop, blockScreenTop, natural.top, gaps, scale)))
  return tops.map((top, index) => ({ top, bottom: tops[index + 1] ?? natural.bottom }))
}

export function measureBlocks(view: EditorView, gaps: readonly Gap[]): Measured {
  const root = view.dom
  const rootRect = root.getBoundingClientRect()
  const scale = root.offsetWidth > 0 ? rootRect.width / root.offsetWidth : 1
  const metrics: BlockMetric[] = []
  const offsets: number[] = []
  const nodes: PmNode[] = []
  const probes = new Map<number, readonly Probe[]>()
  view.state.doc.forEach((node, offset, index) => {
    const dom = view.nodeDOM(offset)
    if (!(dom instanceof HTMLElement)) return
    const above = shiftAt(gaps, offset)
    const inside = shiftInside(gaps, offset, offset + node.nodeSize)
    const natural = { top: dom.offsetTop - above, bottom: dom.offsetTop + dom.offsetHeight - above - inside }
    const kind = node.type.name
    let lines: BlockMetric['lines'] = null
    let breakable: BlockMetric['breakable'] = 'none'
    if (TEXT_BLOCKS.has(kind)) {
      breakable = 'lines'
      lines = () => {
        const measured = textLines(dom, scale, natural)
        probes.set(index, measured.probes)
        return measured.lines
      }
    } else if (kind === 'table') {
      breakable = 'rows'
      lines = () => rowLines(dom, scale, natural)
    }
    metrics.push({ ...natural, lines, breakable, breakBefore: index > 0 && nodes[index - 1]?.type.name === 'pageBreak' })
    offsets.push(offset)
    nodes.push(node)
  })
  return { metrics, offsets, nodes, probes }
}
