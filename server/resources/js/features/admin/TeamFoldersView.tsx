import { useState, type FormEvent } from 'react'
import { router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import { StatusChip } from '@/ui/kit'
import List from '@mui/material/List'
import Paper from '@mui/material/Paper'
import type { GroupView, TeamFolderView } from '@/types/api'
import { useT } from '@/i18n'
import { serverError } from '@/i18n/serverErrors'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { TextField } from '@/ui/Fields'
import { Icon } from '@/ui/Icon'
import { AdminPage } from './AdminPage'
import { TeamFolderCard } from './TeamFolderCard'
import { bytesFromGigabytes } from './teamFolderQuota'
import { InfoIcon, PlusIcon } from 'lucide-react'

const keep = { preserveScroll: true, preserveState: true } as const

export function TeamFoldersView({ folders, groups }: { folders: TeamFolderView[]; groups: GroupView[] }) {
  const t = useT()
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function create(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    router.post(
      '/admin/team-folders',
      { name: String(data.get('name') ?? ''), quotaBytes: bytesFromGigabytes(String(data.get('quota') ?? '')) },
      {
        ...keep,
        onSuccess: () => {
          setCreating(false)
          setError(null)
        },
        onError: (errors) => setError(serverError(t, errors.name ?? errors.quotaBytes) ?? t('error.generic')),
      },
    )
  }

  return (
    <AdminPage
      title={t('admin.teams.title')}
      lead={t('admin.teams.lead')}
      actions={
        <Button variant="filled" icon={PlusIcon} onClick={() => setCreating(true)}>
          {t('admin.teams.create')}
        </Button>
      }
    >
      {folders.length === 0 ? <StatusChip icon={<Icon icon={InfoIcon} size={18} />} label={t('admin.teams.empty')} /> : null}
      {folders.some((folder) => folder.deletedAt !== null) ? <StatusChip icon={<Icon icon={InfoIcon} size={18} />} label={t('admin.teams.deletedNote')} spaced /> : null}
      {folders.length > 0 ? (
        <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden', maxWidth: 900, borderColor: 'divider' }}>
          <List disablePadding aria-label={t('admin.teams.title')}>
            {folders.map((folder) => (
              <TeamFolderCard key={folder.id} folder={folder} groups={groups} />
            ))}
          </List>
        </Paper>
      ) : null}
      {creating ? (
        <Dialog
          open
          onOpenChange={(open) => (open ? undefined : setCreating(false))}
          title={t('admin.teams.create')}
          width={480}
        >
          <Box component="form" onSubmit={create} sx={{ display: 'grid', gap: 2, pt: 1 }}>
            <TextField name="name" label={t('admin.teams.name')} required autoFocus error={error} />
            <TextField name="quota" type="number" label={t('admin.teams.quota')} />
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
              <Button onClick={() => setCreating(false)}>{t('common.cancel')}</Button>
              <Button type="submit" variant="filled">
                {t('admin.teams.create')}
              </Button>
            </Box>
          </Box>
        </Dialog>
      ) : null}
    </AdminPage>
  )
}
