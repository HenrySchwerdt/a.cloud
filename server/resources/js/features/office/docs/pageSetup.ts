import type { PageSetup } from './wire'

export type PaperId = 'a4' | 'a5' | 'letter' | 'legal'

export const PAPERS: Readonly<Record<PaperId, { width: number; height: number }>> = {
  a4: { width: 595.3, height: 841.9 },
  a5: { width: 419.5, height: 595.3 },
  letter: { width: 612, height: 792 },
  legal: { width: 612, height: 1008 },
}

export const PAPER_IDS: readonly PaperId[] = ['a4', 'a5', 'letter', 'legal']

export const PT_PER_CM = 72 / 2.54

export const cmOf = (pt: number): number => Math.round((pt / PT_PER_CM) * 100) / 100

export const ptOf = (cm: number): number => Math.round(cm * PT_PER_CM * 10) / 10

export function paperOf(page: PageSetup): PaperId | null {
  const short = Math.min(page.width, page.height)
  const long = Math.max(page.width, page.height)
  return PAPER_IDS.find((id) => Math.abs(PAPERS[id].width - short) < 2 && Math.abs(PAPERS[id].height - long) < 2) ?? null
}

export function withPaper(page: PageSetup, paper: PaperId, landscape: boolean): PageSetup {
  const size = PAPERS[paper]
  return { ...page, landscape, width: landscape ? size.height : size.width, height: landscape ? size.width : size.height }
}

export function parseCm(text: string): number | null {
  const value = Number(text.replace(',', '.'))
  return Number.isFinite(value) && value >= 0 && value < 30 ? value : null
}
