import Alert from '@mui/material/Alert'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import type { AdminNote } from './types'
import { TriangleAlertIcon } from 'lucide-react'

function noteText(note: AdminNote, t: ReturnType<typeof useT>): string | null {
  switch (note.kind) {
    case 'backup_old':
      return note.details.days === 'never' ? t('home.admin.backup_never') : t('home.admin.backup_old', note.details)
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
  const text = notes.flatMap((note) => {
    const line = noteText(note, t)
    return line ? [line] : []
  })
  return (
    <Alert severity="warning" icon={<Icon icon={TriangleAlertIcon} size={20} />} action={<Button variant="neutral" compact href="/admin">{t('home.admin.open')}</Button>} sx={{ mb: 3 }}>
      {text.join(' · ')}
    </Alert>
  )
}
