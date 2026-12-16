import type { ChatMessage } from '@/types/api'

export type MessageGroup = {
  kind: 'group'
  key: string
  sender: string
  senderName: string
  own: boolean
  at: number
  messages: ChatMessage[]
}

export type TimelineItem = { kind: 'day'; key: string; at: number } | { kind: 'unread'; key: string } | MessageGroup

export const GROUP_GAP_MS = 5 * 60 * 1000

export function toMillis(at: number): number {
  return at < 100_000_000_000 ? at * 1000 : at
}

export function dayKey(at: number): string {
  const date = new Date(toMillis(at))
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
}

export function dayDistance(at: number, now: number): number {
  const start = (value: number) => {
    const date = new Date(value)
    return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  }
  return Math.round((start(now) - start(toMillis(at))) / 86_400_000)
}

export function continues(previous: ChatMessage, next: ChatMessage): boolean {
  return (
    previous.sender === next.sender &&
    previous.kind !== 'state' &&
    next.kind !== 'state' &&
    dayKey(previous.at) === dayKey(next.at) &&
    toMillis(next.at) - toMillis(previous.at) <= GROUP_GAP_MS
  )
}

export function groupMessages(messages: readonly ChatMessage[], firstUnread: string | null): TimelineItem[] {
  const items: TimelineItem[] = []
  let current: MessageGroup | null = null
  let previous: ChatMessage | null = null
  for (const message of messages) {
    if (previous === null || dayKey(previous.at) !== dayKey(message.at)) {
      items.push({ kind: 'day', key: `day-${dayKey(message.at)}`, at: message.at })
      current = null
    }
    if (firstUnread === message.id) {
      items.push({ kind: 'unread', key: `unread-${message.id}` })
      current = null
    }
    if (current !== null && previous !== null && continues(previous, message)) {
      current.messages.push(message)
    } else {
      current = { kind: 'group', key: `group-${message.id}`, sender: message.sender, senderName: message.senderName, own: message.own, at: message.at, messages: [message] }
      items.push(current)
    }
    previous = message
  }
  return items
}
