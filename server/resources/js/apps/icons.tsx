import { Icon, type LucideIcon } from '@/ui/Icon'
import { cn } from '@/ui/shadcn/utils'
import { CalendarDaysIcon, FileTextIcon, FolderIcon, HouseIcon, LayoutDashboardIcon, MailIcon, SearchIcon, ShieldIcon, UserCogIcon, UsersIcon, MessagesSquareIcon, VideoIcon } from 'lucide-react'

export const APP_GLYPHS = { home: HouseIcon, files: FolderIcon, calendar: CalendarDaysIcon, contacts: UsersIcon, meet: VideoIcon, chat: MessagesSquareIcon, wiki: FileTextIcon, projects: LayoutDashboardIcon, mail: MailIcon, admin: ShieldIcon, account: UserCogIcon, search: SearchIcon } as const satisfies Record<string, LucideIcon>

export type AppId = keyof typeof APP_GLYPHS

export function markUrl(): string {
  return '/favicon.svg?v=3'
}

export function AppIcon({ app, size = 24, className }: { app: AppId; size?: number; className?: string }) {
  return (
    <span className={cn('inline-flex flex-none text-primary', className)}>
      <Icon icon={APP_GLYPHS[app]} size={size} />
    </span>
  )
}
