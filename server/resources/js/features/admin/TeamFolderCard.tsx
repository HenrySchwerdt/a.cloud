import { useState } from 'react'
import { router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import { StatusChip } from '@/ui/kit'
import ListItem from '@mui/material/ListItem'
import { ListAction } from '@/ui/kit'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import type { GroupView, TeamFolderView } from '@/types/api'
import { useFormat, useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { Icon } from '@/ui/Icon'
import { TeamFolderDialog } from './TeamFolderDialog'
import { FolderSymlinkIcon, PencilIcon } from 'lucide-react'

const keep = { preserveScroll: true, preserveState: true } as const

export function TeamFolderCard({ folder, groups }: { folder: TeamFolderView; groups: GroupView[] }) {
  const t = useT()
  const format = useFormat()
  const [dialog, setDialog] = useState<'edit' | 'purge' | null>(null)
  const isDeleted = folder.deletedAt !== null
  const quota = folder.quotaBytes === null ? t('admin.teams.noQuota') : t('admin.teams.quotaOf', { used: format.bytes(folder.used), quota: format.bytes(folder.quotaBytes) })
  return (
    <ListItem
      disablePadding
      divider
      aria-label={folder.name}
      secondaryAction={
        isDeleted ? (
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button variant="tonal" onClick={() => router.post(`/admin/team-folders/${folder.id}/restore`, {}, keep)}>
              {t('admin.teams.restore')}
            </Button>
            <Button variant="danger" onClick={() => setDialog('purge')}>
              {t('admin.teams.purge')}
            </Button>
          </Box>
        ) : (
          <Button variant="text" icon={PencilIcon} onClick={() => setDialog('edit')}>
            {t('admin.teams.edit')}
          </Button>
        )
      }
    >
      <ListAction variant="card" trailingSpace={isDeleted} onClick={isDeleted ? undefined : () => setDialog('edit')}>
        <ListItemIcon sx={{ mt: 0.5 }}>
          <Icon icon={FolderSymlinkIcon} size={24} />
        </ListItemIcon>
        <ListItemText
          primary={folder.name}
          secondary={
            <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, alignItems: 'center', mt: 0.5 }}>
              <span>{quota}</span>
              <span aria-hidden>·</span>
              {isDeleted ? <StatusChip label={t('admin.teams.deleted')} /> : null}
              {folder.groups.map((granted) => (
                <StatusChip key={granted.groupId} outlined label={`${granted.name} · ${t(`admin.teams.role.${granted.role}`)}`} />
              ))}
              {!isDeleted && folder.groups.length === 0 ? <span>{t('admin.teams.noGroups')}</span> : null}
            </Box>
          }
          slotProps={{ primary: { sx: { fontWeight: 450 } }, secondary: { component: 'div' } }}
        />
      </ListAction>
      {dialog === 'edit' ? <TeamFolderDialog folder={folder} groups={groups} onClose={() => setDialog(null)} /> : null}
      {dialog === 'purge' ? (
        <Dialog
          open
          onOpenChange={(open) => (open ? undefined : setDialog(null))}
          title={t('admin.teams.purgeTitle', { name: folder.name })}
          description={t('admin.teams.purgeBody')}
          actions={
            <>
              <Button onClick={() => setDialog(null)}>{t('common.cancel')}</Button>
              <Button variant="danger" onClick={() => router.delete(`/admin/team-folders/${folder.id}/purge`, { ...keep, onSuccess: () => setDialog(null) })}>
                {t('admin.teams.purge')}
              </Button>
            </>
          }
        />
      ) : null}
    </ListItem>
  )
}
