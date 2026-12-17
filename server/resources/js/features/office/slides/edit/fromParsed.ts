import type { SlideParagraph, SlideRun, TextBody } from '@/types/api'
import type { ParsedParagraph, ParsedRun } from '@/ui/hooks/textBox/types'

function runOf(run: ParsedRun, scale: number): SlideRun {
  if (run.kind === 'break') return { kind: 'break' }
  if (run.kind === 'field') return JSON.parse(run.json)
  const { sizePx, ...rest } = run
  return { ...rest, ...(sizePx === undefined ? {} : { size: Math.round((sizePx / scale) * 10) / 10 }) }
}

export function fromParsed(parsed: readonly ParsedParagraph[], scale: number, previous: TextBody): TextBody {
  const paragraphs = parsed.map((item): SlideParagraph => {
    const props = item.props ? JSON.parse(item.props) : { level: 0 }
    return { ...props, runs: item.runs.map((run) => runOf(run, scale)) }
  })
  return { ...previous, paragraphs: paragraphs.length ? paragraphs : [{ level: 0, runs: [] }] }
}
