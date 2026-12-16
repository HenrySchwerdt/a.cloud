import { lazy, type ComponentType } from 'react'
import type { Translator, MessageKey } from '@/i18n'
import type { BottomItem } from '@/features/shell'
import { FilesNav, NewMenu, SearchBox } from '@/features/files'
import { UploadCard } from '@/features/upload'
import { NavSlot } from './NavSlot'
import type { AppId } from './icons'

export type SuiteApp = {
  id: AppId
  label: MessageKey
  home: string
  prefix: string
  adminOnly: boolean
  Nav: ComponentType
  Search?: ComponentType
  Action?: ComponentType
  Fab?: ComponentType
  Extras?: ComponentType
  bottomItems?: (path: string, t: Translator) => BottomItem[]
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
    { href: '/files/home', icon: 'home', label: t('nav.home.short'), active: path === '/files/home' },
    { href: '/files', icon: 'hard_drive', label: t('nav.myFiles.short'), active: mine },
    { href: '/files/recent', icon: 'schedule', label: t('nav.recent.short'), active: path === '/files/recent' },
    { href: '/files/starred', icon: 'star', label: t('nav.starred'), active: path === '/files/starred' },
    { href: '/files/shared', icon: 'group', label: t('nav.shared.short'), active: path === '/files/shared' },
  ]
}

export const APPS: readonly SuiteApp[] = [
  { id: 'files', label: 'app.files', home: '/files', prefix: '/files', adminOnly: false, Nav: FilesNav, Search: SearchBox, Action: FilesAction, Fab: FilesFab, Extras: UploadCard, bottomItems: filesBottom },
  { id: 'calendar', label: 'app.calendar', home: '/calendar', prefix: '/calendar', adminOnly: false, Nav: NavSlot },
  { id: 'admin', label: 'app.admin', home: '/admin', prefix: '/admin', adminOnly: true, Nav: AdminNav },
  { id: 'account', label: 'app.account', home: '/account', prefix: '/account', adminOnly: false, Nav: AccountNav },
]

export function visibleApps(isAdmin: boolean): readonly SuiteApp[] {
  return APPS.filter((app) => !app.adminOnly || isAdmin)
}

export function appForPath(path: string): SuiteApp {
  const match = APPS.filter((app) => path === app.prefix || path.startsWith(`${app.prefix}/`)).sort((a, b) => b.prefix.length - a.prefix.length)[0]
  return match ?? APPS[0] ?? { id: 'files', label: 'app.files', home: '/files', prefix: '/files', adminOnly: false, Nav: FilesNav }
}
