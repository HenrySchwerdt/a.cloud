import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import type { AdminNote } from './types'

export function AdminNotes({ notes }: { notes: AdminNote[] }) {
  const t = useT()
  return (
    <Box role="status" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, py: 1.25, borderRadius: 3, backgroundColor: 'errorContainer.main', color: 'errorContainer.contrastText', mb: 4 }}>
      <Icon name="warning" size={20} />
      <Typography variant="body1" sx={{ flex: 1 }}>
        {notes.map((note) => t(`home.admin.${note.kind}`, note.details)).join(' · ')}
      </Typography>
      <Button variant="text" href="/admin">
        {t('home.admin.open')}
      </Button>
    </Box>
  )
}
