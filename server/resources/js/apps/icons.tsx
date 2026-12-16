import { LogoMark } from '@/ui/Logo'
import account from './marks/account.svg'
import admin from './marks/admin.svg'
import calendar from './marks/calendar.svg'
import contacts from './marks/contacts.svg'
import files from './marks/files.svg'
import meet from './marks/meet.svg'
import projects from './marks/projects.svg'
import wiki from './marks/wiki.svg'

const icons = { files, calendar, contacts, meet, wiki, projects, admin, account }

export type AppId = keyof typeof icons | 'home'

export function markUrl(app: AppId): string {
  return app === 'home' ? '/favicon.svg?v=3' : icons[app]
}

export function AppIcon({ app, size = 40 }: { app: AppId; size?: number }) {
  return app === 'home' ? <LogoMark size={size} /> : <img src={icons[app]} width={size} height={size} alt="" />
}
