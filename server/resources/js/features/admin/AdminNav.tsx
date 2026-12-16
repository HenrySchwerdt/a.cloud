import { usePage } from '@inertiajs/react'
import List from '@mui/material/List'
import { useT } from '@/i18n'
import { NavItem } from '@/ui/NavItem'
import { FolderSymlinkIcon, LayoutDashboardIcon, ReceiptTextIcon, UserIcon, UserLockIcon, UsersRoundIcon } from 'lucide-react'

export function AdminNav() {
  const t = useT()
  const path = new URL(usePage().url, 'http://local').pathname
  return (
    <List component="nav" aria-label={t('app.admin')} disablePadding sx={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
      <NavItem href="/admin" icon={LayoutDashboardIcon} label={t('admin.nav.home')} active={path === '/admin'} />
      <NavItem href="/admin/users" icon={UserIcon} label={t('admin.nav.users')} active={path.startsWith('/admin/users')} />
      <NavItem href="/admin/groups" icon={UsersRoundIcon} label={t('admin.nav.groups')} active={path.startsWith('/admin/groups')} />
      <NavItem href="/admin/team-folders" icon={FolderSymlinkIcon} label={t('admin.nav.teamFolders')} active={path.startsWith('/admin/team-folders')} />
      <NavItem href="/admin/audit" icon={ReceiptTextIcon} label={t('admin.nav.audit')} active={path.startsWith('/admin/audit')} />
      <NavItem href="/admin/sso" icon={UserLockIcon} label={t('admin.nav.sso')} active={path.startsWith('/admin/sso')} />
    </List>
  )
}
