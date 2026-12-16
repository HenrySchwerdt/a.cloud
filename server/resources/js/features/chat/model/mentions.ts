import type { ChatMember } from '@/types/api'
import { linkParts } from '@/features/meet/light'

export type ActiveMention = { start: number; query: string }

export type BodyPart = { text: string; href: string | null; mention: boolean }

export function activeMention(text: string, caret: number): ActiveMention | null {
  const before = text.slice(0, caret)
  const at = before.lastIndexOf('@')
  if (at < 0) return null
  const lead = at === 0 ? '' : (before[at - 1] ?? '')
  const query = before.slice(at + 1)
  if ((lead !== '' && !/\s/.test(lead)) || /\s/.test(query) || query.length > 40) return null
  return { start: at, query }
}

export function filterMembers(members: readonly ChatMember[], query: string, limit = 6): ChatMember[] {
  const needle = query.toLowerCase()
  return members
    .filter((member) => member.membership === 'join')
    .filter((member) => needle === '' || member.name.toLowerCase().includes(needle) || member.username.toLowerCase().includes(needle))
    .slice(0, limit)
}

export function insertMention(text: string, mention: ActiveMention, caret: number, name: string): { text: string; caret: number } {
  const inserted = `@${name} `
  return { text: text.slice(0, mention.start) + inserted + text.slice(caret), caret: mention.start + inserted.length }
}

function escaped(name: string): string {
  return name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function mentionPattern(names: readonly string[]): RegExp | null {
  const sorted = names.filter((name) => name !== '').sort((a, b) => b.length - a.length)
  if (sorted.length === 0) return null
  return new RegExp(`(^|\\s)@(${sorted.map(escaped).join('|')})(?![\\p{L}\\p{N}_])`, 'gu')
}

export function mentionedIds(text: string, members: readonly ChatMember[]): string[] {
  const found = new Set<string>()
  for (const member of members) {
    const pattern = mentionPattern([member.name, member.username])
    if (pattern && pattern.test(text)) found.add(member.userId)
  }
  return [...found]
}

function mentionSplit(body: string, names: readonly string[]): BodyPart[] {
  const pattern = mentionPattern(names)
  if (!pattern) return [{ text: body, href: null, mention: false }]
  const parts: BodyPart[] = []
  let last = 0
  for (const match of body.matchAll(pattern)) {
    const lead = match[1] ?? ''
    const start = match.index + lead.length
    if (start > last) parts.push({ text: body.slice(last, start), href: null, mention: false })
    parts.push({ text: `@${match[2] ?? ''}`, href: null, mention: true })
    last = start + 1 + (match[2]?.length ?? 0)
  }
  if (last < body.length) parts.push({ text: body.slice(last), href: null, mention: false })
  return parts
}

export function bodyParts(body: string, names: readonly string[]): BodyPart[] {
  return mentionSplit(body, names).flatMap((part) => (part.mention ? [part] : linkParts(part.text).map((link) => ({ ...link, mention: false }))))
}
