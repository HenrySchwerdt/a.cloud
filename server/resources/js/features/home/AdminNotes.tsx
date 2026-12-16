import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import type { AdminNote } from './types'

function noteText(note: AdminNote, t: ReturnType<typeof useT>): string | null {
  switch (note.kind) {
    case 'backup_old':
      return t('home.admin.backup_old', note.details)
    case 'update_available':
      return t('home.admin.update_available', note.details)
    case 'storage_low':
      return t('home.admin.storage_low', note.details)
    default:
      return null
  }
}

export function AdminNotes({ notes }: { notes: AdminNote[] }) {
  const t = useT()
  return (
    <Box role="status" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, py: 1.25, borderRadius: 3, backgroundColor: 'errorContainer.main', color: 'errorContainer.contrastText', mb: 4 }}>
      <Icon name="warning" size={20} />
      <Typography variant="body1" sx={{ flex: 1 }}>
        {notes.flatMap((note) => { const text = noteText(note, t); return text ? [text] : [] }).join(' · ')}
      </Typography>
      <Button variant="text" href="/admin">
        {t('home.admin.open')}
      </Button>
    </Box>
  )
}
