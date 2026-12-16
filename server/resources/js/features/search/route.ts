import type { SearchKind } from '@/types/api'
import { withQuery } from '@/http/url'

const KINDS: readonly SearchKind[] = ['file', 'wiki', 'issue', 'mail', 'chat', 'event', 'contact', 'person']

export function kindsOf(url: string): SearchKind[] {
  const raw = new URL(url, 'http://local').searchParams.get('kinds') ?? ''
  return KINDS.filter((kind) => raw.split(',').includes(kind))
}

export function cursorOf(url: string): string | null {
  return new URL(url, 'http://local').searchParams.get('cursor')
}

export function resultsHref(query: string, kinds: readonly SearchKind[], cursor?: string | null): string {
  return withQuery('/search/results', { q: query, kinds: kinds.join(','), cursor })
}
