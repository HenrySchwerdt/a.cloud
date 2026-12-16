import Box from '@mui/material/Box'
import { Icon, type LucideIcon } from '@/ui/Icon'
import { CalendarDaysIcon, FileTextIcon, MailIcon, FolderIcon, HouseIcon, LayoutDashboardIcon, ShieldIcon, UserCogIcon, UsersIcon, VideoIcon } from 'lucide-react'

const appIcons = { files: FolderIcon, calendar: CalendarDaysIcon, contacts: UsersIcon, meet: VideoIcon, wiki: FileTextIcon, projects: LayoutDashboardIcon, mail: MailIcon, admin: ShieldIcon, account: UserCogIcon } as const satisfies Record<string, LucideIcon>

export type AppId = keyof typeof appIcons | 'home'

export function markUrl(): string {
  return '/favicon.svg?v=3'
}

export function AppIcon({ app, size = 24 }: { app: AppId; size?: number }) {
  return <Box component="span" sx={{ display: 'inline-flex', flex: 'none', color: 'primary.main' }}><Icon icon={app === 'home' ? HouseIcon : appIcons[app]} size={size} /></Box>
}
