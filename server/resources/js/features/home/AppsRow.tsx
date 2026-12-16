import Box from '@mui/material/Box'
import { Pressable } from '@/ui/kit'
import Typography from '@mui/material/Typography'
import { visibleApps } from '@/apps/registry'
import { AppIcon } from '@/apps/icons'
import { useT } from '@/i18n'

export function AppsRow({ isAdmin, calls }: { isAdmin: boolean; calls: boolean }) {
  const t = useT()
  return (
    <Box component="nav" aria-label={t('home.apps')} sx={{ display: 'flex', gap: { xs: 1, md: 2 }, flexWrap: 'wrap' }}>
      {visibleApps(isAdmin, calls).filter((app) => app.id !== 'home').map((app) => (
        <Pressable key={app.id} href={app.home} sx={{ flexDirection: 'row', alignItems: 'center', gap: 1.5, minWidth: 160, height: 48, px: 2, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', borderRadius: 2, '&:hover': { bgcolor: 'action.hover' } }}>
          <AppIcon app={app.id} />
          <Typography variant="subtitle2" component="span">{t(app.label)}</Typography>
        </Pressable>
      ))}
    </Box>
  )
}
