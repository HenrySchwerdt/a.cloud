import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import CardActionArea from '@mui/material/CardActionArea'
import Typography from '@mui/material/Typography'
import type { SystemStats } from '@/types/api'
import { useFormat, useT } from '@/i18n'
import { Icon, type IconName } from '@/ui/Icon'
import { AdminPage } from './AdminPage'

function Stat({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <Card sx={{ p: 2.5, display: 'flex', alignItems: 'center', gap: 2 }}>
      <Box sx={{ width: 48, height: 48, borderRadius: '50%', display: 'grid', placeItems: 'center', backgroundColor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }}>
        <Icon name={icon} size={24} />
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

function Shortcut({ href, icon, title, body }: { href: string; icon: IconName; title: string; body: string }) {
  return (
    <Card>
      <CardActionArea href={href} sx={{ p: 2.5, display: 'flex', alignItems: 'center', gap: 2 }}>
        <Icon name={icon} size={28} sx={{ color: 'primary.main' }} />
        <Box sx={{ flex: 1 }}>
          <Typography variant="subtitle1">{title}</Typography>
          <Typography variant="body2" color="text.secondary">
            {body}
          </Typography>
        </Box>
        <Icon name="chevron_right" size={24} sx={{ color: 'text.secondary' }} />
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
        <Stat icon="person" label={t('admin.stats.users')} value={format.number(stats.users)} />
        <Stat icon="description" label={t('admin.stats.files')} value={format.number(stats.files)} />
        <Stat icon="storage" label={t('admin.stats.storage')} value={format.bytes(stats.storedBytes)} />
        <Stat icon="sync" label={t('admin.stats.version')} value={stats.version} />
      </Box>
      <Typography variant="subtitle1" component="h2" sx={{ mb: 1.5 }}>
        {t('admin.home.manage')}
      </Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 2 }}>
        <Shortcut href="/admin/users" icon="manage_accounts" title={t('admin.nav.users')} body={t('admin.home.usersBody')} />
        <Shortcut href="/admin/groups" icon="groups" title={t('admin.nav.groups')} body={t('admin.home.groupsBody')} />
      </Box>
    </AdminPage>
  )
}
