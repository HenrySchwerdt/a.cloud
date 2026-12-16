import { useState, type FormEvent } from 'react'
import { router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import Divider from '@mui/material/Divider'
import type { GroupView, TeamFolderView } from '@/types/api'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { TextField } from '@/ui/Fields'
import { TeamFolderGroups } from './TeamFolderGroups'
import { bytesFromGigabytes, gigabytesFromBytes } from './teamFolderQuota'

const keep = { preserveScroll: true, preserveState: true } as const

type Props = { folder: TeamFolderView; groups: GroupView[]; onClose: () => void }

export function TeamFolderDialog({ folder, groups, onClose }: Props) {
  const t = useT()
  const [confirming, setConfirming] = useState(false)
  function save(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    router.put(`/admin/team-folders/${folder.id}`, { name: String(data.get('name') ?? ''), quotaBytes: bytesFromGigabytes(String(data.get('quota') ?? '')) }, { ...keep, onSuccess: onClose })
  }
  if (confirming) {
    return (
      <Dialog
        open
        onOpenChange={(open) => (open ? undefined : setConfirming(false))}
        title={t('admin.teams.deleteTitle', { name: folder.name })}
        description={t('admin.teams.deleteBody')}
        actions={
          <>
            <Button onClick={() => setConfirming(false)}>{t('common.cancel')}</Button>
            <Button variant="danger" onClick={() => router.delete(`/admin/team-folders/${folder.id}`, { ...keep, onSuccess: onClose })}>
              {t('admin.teams.delete')}
            </Button>
          </>
        }
      />
    )
  }
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())} title={folder.name} width={640}>
      <Box component="form" id="team-folder-form" onSubmit={save} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1.4fr 1fr' }, gap: 2, pt: 1, mb: 3 }}>
        <TextField name="name" label={t('admin.teams.name')} defaultValue={folder.name} required />
        <TextField name="quota" type="number" label={t('admin.teams.quota')} defaultValue={gigabytesFromBytes(folder.quotaBytes)} />
      </Box>
      <Divider sx={{ mb: 3 }} />
      <TeamFolderGroups folder={folder} groups={groups} />
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 4 }}>
        <Button variant="text" onClick={() => setConfirming(true)}>
          {t('admin.teams.delete')}
        </Button>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" form="team-folder-form" variant="filled">
            {t('admin.teams.save')}
          </Button>
        </Box>
      </Box>
    </Dialog>
  )
}
