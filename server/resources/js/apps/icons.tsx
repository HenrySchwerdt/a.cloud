import { Icon, type IconName } from '@/ui/Icon'

const icons = { files: 'folder', calendar: 'calendar_month', contacts: 'group', meet: 'videocam', wiki: 'article', projects: 'dashboard', admin: 'shield', account: 'manage_accounts' } as const satisfies Record<string, IconName>

export type AppId = keyof typeof icons | 'home'

export function markUrl(): string {
  return '/favicon.svg?v=3'
}

export function AppIcon({ app, size = 24 }: { app: AppId; size?: number }) {
  return <Icon name={app === 'home' ? 'home' : icons[app]} size={size} sx={{ color: 'primary.main' }} />
}
