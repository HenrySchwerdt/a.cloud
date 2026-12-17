import type { SearchKind } from '@/types/api'
import { withQuery } from '@/http/url'

const KINDS: readonly SearchKind[] = ['file', 'wiki', 'issue', 'mail', 'chat', 'event', 'contact', 'person']
const DAY_SECONDS = 86_400

export const DATE_DAYS: Record<string, number> = { day: 1, week: 7, month: 30, year: 365 }

export type Narrowing = { kinds?: readonly SearchKind[]; cursor?: string | null; from?: number | null }

export function kindsOf(url: string): SearchKind[] {
  const raw = new URL(url, 'http://local').searchParams.get('kinds') ?? ''
  return KINDS.filter((kind) => raw.split(',').includes(kind))
}

export function cursorOf(url: string): string | null {
  return new URL(url, 'http://local').searchParams.get('cursor')
}

export function fromOf(url: string): number | null {
  const raw = Number(new URL(url, 'http://local').searchParams.get('from'))
  return Number.isFinite(raw) && raw > 0 ? raw : null
}

export function resultsHref(query: string, narrowing: Narrowing = {}): string {
  return withQuery('/search/results', { q: query, kinds: (narrowing.kinds ?? []).join(','), cursor: narrowing.cursor, from: narrowing.from })
}

export function sinceSeconds(label: string, nowMs: number): number | null {
  const days = DATE_DAYS[label]
  return days === undefined ? null : Math.floor(nowMs / 1000) - days * DAY_SECONDS
}

export function personOperator(name: string): string {
  return `von:"${name.replaceAll('"', '')}"`
}

export function withPerson(query: string, name: string): string {
  const operator = personOperator(name)
  return query.includes(operator) ? query : `${query} ${operator}`.trim()
}

export function withoutPerson(query: string, name: string): string {
  return query.replace(personOperator(name), '').replace(/\s+/g, ' ').trim()
}
