import { call, httpApi } from '@/http/client'
import type { WikiPageHit } from '@/types/api'
import type { Suggestion } from '@/ui/SuggestMenu'
import { FileTextIcon, UserIcon } from 'lucide-react'

export type PersonChoice = { id: number; name: string }

export async function findPeople(query: string): Promise<(Suggestion & { person: PersonChoice })[]> {
  const found = await httpApi.shareTargets(query)
  return found.people.slice(0, 8).map((person) => ({ id: String(person.id), label: person.displayName, icon: UserIcon, person: { id: person.id, name: person.displayName } }))
}

export async function findPages(query: string): Promise<(Suggestion & { page: WikiPageHit })[]> {
  const found = await call<WikiPageHit[]>('get', `/wiki/find?q=${encodeURIComponent(query)}`)
  return found.slice(0, 8).map((page) => ({ id: String(page.id), label: `${page.emoji ? `${page.emoji} ` : ''}${page.title}`, description: page.spaceName, icon: FileTextIcon, page }))
}
