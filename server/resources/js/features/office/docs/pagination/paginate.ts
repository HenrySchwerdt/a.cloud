export type Line = { top: number; bottom: number }

export type BlockMetric = {
  top: number
  bottom: number
  lines: (() => readonly Line[]) | null
  breakable: 'lines' | 'rows' | 'none'
  breakBefore?: boolean
}

export type Geometry = { contentHeight: number; gap: number }

export type Break = { block: number; line: number | null; height: number }

export type Pagination = { breaks: Break[]; pages: number; bottom: number }

const MIN_LINES_BEFORE = 2
const MIN_LINES_AFTER = 2

function lineToBreakBefore(lines: readonly Line[], limit: number, shift: number, from: number): number {
  for (let index = from; index < lines.length; index += 1) {
    const line = lines[index]
    if (line && line.bottom + shift > limit + 0.5) return index
  }
  return -1
}

function adjustForOrphans(index: number, total: number, from: number): number | null {
  if (total < MIN_LINES_BEFORE + MIN_LINES_AFTER) return null
  const latest = total - MIN_LINES_AFTER
  const earliest = from + MIN_LINES_BEFORE
  if (earliest > latest || index < earliest) return null
  return Math.min(latest, index)
}

export function paginate(blocks: readonly BlockMetric[], geometry: Geometry): Pagination {
  const { contentHeight, gap } = geometry
  const breaks: Break[] = []
  let shift = 0
  let pageEnd = contentHeight
  let pages = 1
  const advance = () => {
    pageEnd += contentHeight + gap
    pages += 1
  }
  for (const [index, block] of blocks.entries()) {
    if (block.breakBefore && block.top + shift <= pageEnd + 0.5) {
      const height = Math.max(1, pageEnd - (block.top + shift) + gap)
      breaks.push({ block: index, line: null, height })
      shift += height
      advance()
    }
    if (block.bottom + shift <= pageEnd + 0.5) continue
    let lines: readonly Line[] | null = null
    let cursor = 0
    let guard = 0
    while (block.bottom + shift > pageEnd + 0.5 && guard < 4000) {
      guard += 1
      if (lines === null && block.breakable !== 'none' && block.lines) lines = block.lines()
      const split = lines !== null && lines.length > 1
      if (split && lines) {
        const raw: number = lineToBreakBefore(lines, pageEnd, shift, cursor)
        const adjusted: number | null = raw < 0 ? null : block.breakable === 'rows' ? Math.max(raw, cursor + 1) : adjustForOrphans(raw, lines.length, cursor)
        const line: number | null = adjusted
        const target = line === null ? undefined : lines[line]
        if (line !== null && target) {
          const top = target.top + shift
          const height = Math.max(1, pageEnd - top + gap)
          breaks.push({ block: index, line, height })
          shift += height
          cursor = line
          advance()
          continue
        }
        if (cursor > 0) {
          advance()
          continue
        }
      }
      const top = block.top + shift
      if (cursor === 0 && top < pageEnd + gap && block.bottom - block.top <= contentHeight) {
        const height = Math.max(1, pageEnd - top + gap)
        breaks.push({ block: index, line: null, height })
        shift += height
        advance()
        break
      }
      advance()
    }
  }
  return { breaks, pages, bottom: (blocks[blocks.length - 1]?.bottom ?? 0) + shift }
}
