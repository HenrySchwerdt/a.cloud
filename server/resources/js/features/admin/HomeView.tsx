import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import CardActionArea from '@mui/material/CardActionArea'
import Typography from '@mui/material/Typography'
import type { SystemStats } from '@/types/api'
import { useFormat, useT } from '@/i18n'
import { Icon, type LucideIcon } from '@/ui/Icon'
import { AdminPage } from './AdminPage'
import { ChevronRightIcon, DatabaseIcon, FileTextIcon, RefreshCwIcon, UserCogIcon, UserIcon, UsersRoundIcon } from 'lucide-react'

function Stat({ icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <Card sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2 }}>
      <Box sx={{ width: 40, height: 40, borderRadius: 2, display: 'grid', placeItems: 'center', border: '1px solid', borderColor: 'divider', color: 'primary.main' }}>
        <Icon icon={icon} size={24} />
      </Box>
      <Box>
        <Typography variant="h5" component="p">
          {value}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {label}
        </Typography>
      </Box>
    </Card>
  )
}

function Shortcut({ href, icon, title, body }: { href: string; icon: LucideIcon; title: string; body: string }) {
  return (
    <Card>
      <CardActionArea href={href} sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2 }}>
        <Box component="span" sx={{ display: 'inline-flex', flex: 'none', color: 'primary.main' }}><Icon icon={icon} size={28} /></Box>
        <Box sx={{ flex: 1 }}>
          <Typography variant="subtitle1">{title}</Typography>
          <Typography variant="body2" color="text.secondary">
            {body}
          </Typography>
        </Box>
        <Box component="span" sx={{ display: 'inline-flex', flex: 'none', color: 'text.secondary' }}><Icon icon={ChevronRightIcon} size={24} /></Box>
      </CardActionArea>
    </Card>
  )
}

export function HomeView({ stats }: { stats: SystemStats }) {
  const t = useT()
  const format = useFormat()
  return (
    <AdminPage title={t('admin.home.title')} lead={t('admin.home.lead')}>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 2, mb: 4 }}>
        <Stat icon={UserIcon} label={t('admin.stats.users')} value={format.number(stats.users)} />
        <Stat icon={FileTextIcon} label={t('admin.stats.files')} value={format.number(stats.files)} />
        <Stat icon={DatabaseIcon} label={t('admin.stats.storage')} value={format.bytes(stats.storedBytes)} />
        <Stat icon={RefreshCwIcon} label={t('admin.stats.version')} value={stats.version} />
      </Box>
      <Typography variant="subtitle1" component="h2" sx={{ mb: 1.5 }}>
        {t('admin.home.manage')}
      </Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 2 }}>
        <Shortcut href="/admin/users" icon={UserCogIcon} title={t('admin.nav.users')} body={t('admin.home.usersBody')} />
        <Shortcut href="/admin/groups" icon={UsersRoundIcon} title={t('admin.nav.groups')} body={t('admin.home.groupsBody')} />
      </Box>
    </AdminPage>
  )
}
