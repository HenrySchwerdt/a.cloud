import Box from '@mui/material/Box'
import { Icon, type LucideIcon } from '@/ui/Icon'
import { CalendarDaysIcon, FileTextIcon, FolderIcon, HouseIcon, LayoutDashboardIcon, ShieldIcon, UserCogIcon, UsersIcon, MessagesSquareIcon, VideoIcon } from 'lucide-react'

const appIcons = { files: FolderIcon, calendar: CalendarDaysIcon, contacts: UsersIcon, meet: VideoIcon, chat: MessagesSquareIcon, wiki: FileTextIcon, projects: LayoutDashboardIcon, admin: ShieldIcon, account: UserCogIcon } as const satisfies Record<string, LucideIcon>

export type AppId = keyof typeof appIcons | 'home'

export function markUrl(): string {
  return '/favicon.svg?v=3'
}

export function AppIcon({ app, size = 24 }: { app: AppId; size?: number }) {
  return <Box component="span" sx={{ display: 'inline-flex', flex: 'none', color: 'primary.main' }}><Icon icon={app === 'home' ? HouseIcon : appIcons[app]} size={size} /></Box>
}
