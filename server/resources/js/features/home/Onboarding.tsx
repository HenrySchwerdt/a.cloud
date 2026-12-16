import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'

export function Onboarding() {
  const t = useT()
  return (
    <Box component="section" aria-labelledby="home-start" sx={{ maxWidth: 640 }}>
      <Typography id="home-start" variant="h6" component="h2" sx={{ fontWeight: 400, mb: 0.5 }}>
        {t('home.start.title')}
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 2.5 }}>
        {t('home.start.lead')}
      </Typography>
      <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
        <Button variant="filled" icon="upload_file" href="/files">
          {t('home.start.upload')}
        </Button>
        <Button variant="tonal" icon="devices" href="/account/apps">
          {t('home.start.phone')}
        </Button>
        <Button variant="tonal" icon="schedule" href="/calendar">
          {t('home.start.event')}
        </Button>
      </Box>
    </Box>
  )
}
