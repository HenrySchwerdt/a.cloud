import { Suspense, lazy, type ComponentType } from 'react'
import type { Translator, MessageKey } from '@/i18n'
import type { BottomItem } from '@/features/shell'
import { FilesNav, NewMenu, SearchBox } from '@/features/files/light'
import { UploadCard } from '@/features/upload'
import { WikiCreate, WikiSearch } from '@/features/wiki/light'
import { NavSlot } from './NavSlot'
import type { AppId } from './icons'
import { CalendarDaysIcon, ClockIcon, HardDriveIcon, HouseIcon, StarIcon, UsersIcon } from 'lucide-react'

export type SuiteApp = {
  id: AppId
  label: MessageKey
  home: string
  prefix: string
  adminOnly: boolean
  needsCalls?: boolean
  hidden?: boolean
  Nav: ComponentType
  Search?: ComponentType
  Action?: ComponentType
  Fab?: ComponentType
  Extras?: ComponentType
  bottomItems?: (path: string, t: Translator) => BottomItem[]
}

const ContactsSearchLazy = lazy(() => import('@/features/contacts').then((module) => ({ default: module.ContactsSearch })))
const ContactsCreateLazy = lazy(() => import('@/features/contacts').then((module) => ({ default: module.ContactsCreateButton })))

function ContactsSearchSlot() {
  return (
    <Suspense fallback={null}>
      <ContactsSearchLazy />
    </Suspense>
  )
}

function ContactsAction() {
  return (
    <Suspense fallback={null}>
      <ContactsCreateLazy variant="raised" />
    </Suspense>
  )
}

function ContactsFab() {
  return (
    <Suspense fallback={null}>
      <ContactsCreateLazy variant="fab" />
    </Suspense>
  )
}

function WikiCreateRaised() {
  return <WikiCreate variant="raised" />
}

function WikiCreateFab() {
  return <WikiCreate variant="fab" />
}

const ProjectsCreateLazy = lazy(() => import('@/features/projects').then((module) => ({ default: module.CreateButton })))

function ProjectsAction() {
  return (
    <Suspense fallback={null}>
      <ProjectsCreateLazy variant="raised" />
    </Suspense>
  )
}

function ProjectsFab() {
  return (
    <Suspense fallback={null}>
      <ProjectsCreateLazy variant="fab" />
    </Suspense>
  )
}

const AdminNav = lazy(() => import('@/features/admin').then((module) => ({ default: module.AdminNav })))
const AccountNav = lazy(() => import('@/features/account').then((module) => ({ default: module.AccountNav })))

function FilesAction() {
  return <NewMenu variant="raised" />
}

function FilesFab() {
  return <NewMenu variant="fab" />
}

function filesBottom(path: string, t: Translator): BottomItem[] {
  const mine = path === '/files' || path.startsWith('/files/folders')
  return [
    { href: '/files', icon: HardDriveIcon, label: t('nav.myFiles.short'), active: mine },
    { href: '/files/recent', icon: ClockIcon, label: t('nav.recent.short'), active: path === '/files/recent' },
    { href: '/files/starred', icon: StarIcon, label: t('nav.starred'), active: path === '/files/starred' },
    { href: '/files/shared', icon: UsersIcon, label: t('nav.shared.short'), active: path === '/files/shared' },
  ]
}

export function suiteBottom(path: string, t: Translator): BottomItem[] {
  return [
    { href: '/home', icon: HouseIcon, label: t('home.title'), active: path === '/home' },
    { href: '/files', icon: HardDriveIcon, label: t('app.files'), active: path.startsWith('/files') },
    { href: '/calendar', icon: CalendarDaysIcon, label: t('app.calendar'), active: path.startsWith('/calendar') },
  ]
}

export const APPS: readonly SuiteApp[] = [
  { id: 'home', label: 'home.title', home: '/home', prefix: '/home', adminOnly: false, Nav: NavSlot },
  { id: 'files', label: 'app.files', home: '/files', prefix: '/files', adminOnly: false, Nav: FilesNav, Search: SearchBox, Action: FilesAction, Fab: FilesFab, Extras: UploadCard, bottomItems: filesBottom },
  { id: 'calendar', label: 'app.calendar', home: '/calendar', prefix: '/calendar', adminOnly: false, Nav: NavSlot },
  { id: 'chat', label: 'app.chat', home: '/chat', prefix: '/chat', adminOnly: false, Nav: NavSlot },
  { id: 'meet', label: 'app.meet', home: '/meet', prefix: '/meet', adminOnly: false, needsCalls: true, hidden: true, Nav: NavSlot },
  { id: 'contacts', label: 'app.contacts', home: '/contacts', prefix: '/contacts', adminOnly: false, Nav: NavSlot, Search: ContactsSearchSlot, Action: ContactsAction, Fab: ContactsFab },
  { id: 'wiki', label: 'app.wiki', home: '/wiki', prefix: '/wiki', adminOnly: false, Nav: NavSlot, Search: WikiSearch, Action: WikiCreateRaised, Fab: WikiCreateFab },
  { id: 'projects', label: 'app.projects', home: '/projects', prefix: '/projects', adminOnly: false, Nav: NavSlot, Action: ProjectsAction, Fab: ProjectsFab },
  { id: 'admin', label: 'app.admin', home: '/admin', prefix: '/admin', adminOnly: true, Nav: AdminNav },
  { id: 'account', label: 'app.account', home: '/account', prefix: '/account', adminOnly: false, Nav: AccountNav },
]

export function visibleApps(isAdmin: boolean, calls = false): readonly SuiteApp[] {
  return APPS.filter((app) => !app.hidden && (!app.adminOnly || isAdmin) && (!app.needsCalls || calls))
}

export function appForPath(path: string): SuiteApp {
  const match = APPS.filter((app) => path === app.prefix || path.startsWith(`${app.prefix}/`)).sort((a, b) => b.prefix.length - a.prefix.length)[0]
  return match ?? APPS[0] ?? { id: 'files', label: 'app.files', home: '/files', prefix: '/files', adminOnly: false, Nav: FilesNav }
}
