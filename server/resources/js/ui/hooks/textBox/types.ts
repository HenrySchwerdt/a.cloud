export type DomRun = { kind: 'text'; text: string; css: Readonly<Record<string, string>>; href?: string } | { kind: 'break' } | { kind: 'field'; json: string; text: string }

export type DomParagraph = {
  props: string
  align: string
  indentPx: number
  sizePx: number
  marker: string | null
  runs: readonly DomRun[]
}

export type ParsedRun =
  | { kind: 'text'; text: string; bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean; sizePx?: number; color?: string; fontFamily?: string; href?: string }
  | { kind: 'break' }
  | { kind: 'field'; json: string }

export type ParsedParagraph = { props: string | null; runs: ParsedRun[] }

export type TextBoxApi = {
  command: (name: string, value?: string) => void
  setAlign: (align: string) => void
  toggleBullets: () => void
  setSizePx: (px: number) => void
  state: (name: string) => boolean
  sizePx: () => number | null
  focus: () => void
  read: () => ParsedParagraph[]
}

export type TextBoxOptions = { paragraphs: readonly DomParagraph[]; bulletMarker: string; bulletSizePx: number; selectAll: boolean; onChange: () => void; onApi: (api: TextBoxApi | null) => void }
