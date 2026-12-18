import type { Translator } from '@/i18n'
import type { MenuEntry } from '@/ui/Menu'
import { CalendarPlusIcon, MailIcon, MessageSquareIcon, PhoneIcon, SquareCheckBigIcon, UserPlusIcon, VideoIcon } from 'lucide-react'
import { startIn, type FileRef, type Intents, type PersonRef } from './intents'

export type Suite = { calls: boolean; disabled: readonly string[] }

type Offer = { app: string; needsCalls?: boolean; entry: MenuEntry }

function allowed(suite: Suite, offers: readonly (Offer | null)[]): MenuEntry[] {
  return offers.flatMap((offer) => (offer && !suite.disabled.includes(offer.app) && (!offer.needsCalls || suite.calls) ? [offer.entry] : []))
}

export function personEntries(person: PersonRef, t: Translator, suite: Suite, known = true): MenuEntry[] {
  const reachable = Boolean(person.username)
  return allowed(suite, [
    reachable ? { app: 'chat', entry: { id: 'connect-chat', label: t('connect.chat'), icon: MessageSquareIcon, onSelect: () => startIn('chat', { people: [person] }) } } : null,
    reachable ? { app: 'chat', needsCalls: true, entry: { id: 'connect-video', label: t('connect.video'), icon: VideoIcon, onSelect: () => startIn('chat', { people: [person], call: 'video' }) } } : null,
    reachable ? { app: 'chat', needsCalls: true, entry: { id: 'connect-audio', label: t('connect.audio'), icon: PhoneIcon, onSelect: () => startIn('chat', { people: [person], call: 'audio' }) } } : null,
    person.email ? { app: 'mail', entry: { id: 'connect-mail', label: t('connect.mail'), icon: MailIcon, onSelect: () => startIn('mail', { to: [person] }) } } : null,
    { app: 'calendar', entry: { id: 'connect-event', label: t('connect.meet'), icon: CalendarPlusIcon, onSelect: () => startIn('calendar', { guests: [person] }) } },
    known || !person.email ? null : { app: 'contacts', entry: { id: 'connect-contact', label: t('connect.contact'), icon: UserPlusIcon, onSelect: () => startIn('contacts', { name: person.name, email: person.email ?? undefined }) } },
  ])
}

export function fileEntries(file: FileRef, t: Translator, suite: Suite): MenuEntry[] {
  return allowed(suite, [
    { app: 'mail', entry: { id: 'connect-mail', label: t('connect.file.mail'), icon: MailIcon, onSelect: () => startIn('mail', { subject: file.name, files: [file] }) } },
    { app: 'chat', entry: { id: 'connect-chat', label: t('connect.file.chat'), icon: MessageSquareIcon, onSelect: () => startIn('chat', { file }) } },
    { app: 'calendar', entry: { id: 'connect-event', label: t('connect.discuss'), icon: CalendarPlusIcon, onSelect: () => startIn('calendar', { title: file.name, description: file.link }) } },
    { app: 'projects', entry: { id: 'connect-issue', label: t('connect.issue'), icon: SquareCheckBigIcon, onSelect: () => startIn('projects', { summary: file.name, description: file.link }) } },
  ])
}

export type Topic = { title: string; text?: string; link?: string; people?: readonly PersonRef[] }

export type TopicApp = 'mail' | 'chat' | 'calendar' | 'projects'

export function topicEntries(topic: Topic, t: Translator, suite: Suite, from?: TopicApp): MenuEntry[] {
  const body = [topic.text, topic.link].filter(Boolean).join('\n\n')
  const mail: Intents['mail'] = { to: topic.people?.filter((person) => person.email), subject: topic.title, text: body }
  return allowed(
    suite,
    [
      { app: 'calendar', entry: { id: 'connect-event', label: t('connect.event'), icon: CalendarPlusIcon, onSelect: () => startIn('calendar', { title: topic.title, description: body, guests: topic.people }) } },
      { app: 'projects', entry: { id: 'connect-issue', label: t('connect.issue'), icon: SquareCheckBigIcon, onSelect: () => startIn('projects', { summary: topic.title, description: body }) } },
      { app: 'chat', entry: { id: 'connect-chat', label: t('connect.share.chat'), icon: MessageSquareIcon, onSelect: () => startIn('chat', { text: [topic.title, topic.link].filter(Boolean).join(' ') }) } },
      { app: 'mail', entry: { id: 'connect-mail', label: t('connect.share.mail'), icon: MailIcon, onSelect: () => startIn('mail', mail) } },
    ].filter((offer) => offer.app !== from),
  )
}
