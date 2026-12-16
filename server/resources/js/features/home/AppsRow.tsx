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
        <Pressable key={app.id} href={app.home} sx={{ flexDirection: 'column', alignItems: 'flex-start', gap: 0.75, minWidth: 72, pr: 3, py: 0.75, borderRadius: 3 }}>
          <AppIcon app={app.id} size={36} />
          <Typography variant="body2">{t(app.label)}</Typography>
        </Pressable>
      ))}
    </Box>
  )
}
