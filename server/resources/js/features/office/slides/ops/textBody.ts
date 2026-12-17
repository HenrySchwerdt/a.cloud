import type { SlideParagraph, TextBody } from '@/types/api'

export function emptyBody(): TextBody {
  return { paragraphs: [{ level: 0, runs: [] }] }
}

export function bodyFromText(text: string): TextBody {
  const lines = text.split('\n')
  return { paragraphs: lines.map((line): SlideParagraph => ({ level: 0, runs: line === '' ? [] : [{ kind: 'text', text: line }] })) }
}

export function plainText(body: TextBody): string {
  return body.paragraphs.map((paragraph) => paragraph.runs.map((run) => (run.kind === 'text' || run.kind === 'field' ? run.text : '\n')).join('')).join('\n')
}

export function isEmptyBody(body: TextBody): boolean {
  return plainText(body).trim() === ''
}

export function mapRuns(body: TextBody, change: (run: Extract<SlideParagraph['runs'][number], { kind: 'text' }>) => Extract<SlideParagraph['runs'][number], { kind: 'text' }>): TextBody {
  return { ...body, paragraphs: body.paragraphs.map((paragraph) => ({ ...paragraph, runs: paragraph.runs.map((run) => (run.kind === 'text' ? change(run) : run)) })) }
}

export function allRuns(body: TextBody, test: (run: Extract<SlideParagraph['runs'][number], { kind: 'text' }>) => boolean): boolean {
  const runs = body.paragraphs.flatMap((paragraph) => paragraph.runs.filter((run) => run.kind === 'text'))
  return runs.length > 0 && runs.every((run) => run.kind === 'text' && test(run))
}
