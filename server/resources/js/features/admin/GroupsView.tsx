import { useState } from 'react'
import { Form, router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import CardActionArea from '@mui/material/CardActionArea'
import Typography from '@mui/material/Typography'
import type { GroupView } from '@/types/api'
import { useT } from '@/i18n'
import { Button, IconButton } from '@/ui/Button'
import { Dialog, DialogActions } from '@/ui/Dialog'
import { EmptyState } from '@/ui/EmptyState'
import { TextField } from '@/ui/Fields'
import { Icon } from '@/ui/Icon'
import { AdminPage } from './AdminPage'
import { serverError } from '@/i18n/serverErrors'

export function GroupsView({ groups }: { groups: GroupView[] }) {
  const t = useT()
  const [creating, setCreating] = useState(false)
  const [removing, setRemoving] = useState<GroupView | null>(null)
  return (
    <AdminPage
      title={t('admin.groups.title')}
      lead={t('admin.groups.lead')}
      actions={
        <Button variant="filled" icon="group_add" onClick={() => setCreating(true)}>
          {t('admin.groups.add')}
        </Button>
      }
    >
      {groups.length === 0 ? (
        <EmptyState illustration="shared" title={t('admin.groups.empty.title')} body={t('admin.groups.empty.body')} />
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 2 }}>
          {groups.map((group) => (
            <Card key={group.id} sx={{ display: 'flex', alignItems: 'center' }}>
              <CardActionArea href={`/admin/groups/${group.id}`} sx={{ flex: 1, display: 'flex', alignItems: 'center', gap: 2, p: 2 }}>
                <Box sx={{ width: 44, height: 44, borderRadius: '50%', display: 'grid', placeItems: 'center', backgroundColor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }}>
                  <Icon name="groups" size={24} />
                </Box>
                <Box>
                  <Typography variant="subtitle1">{group.name}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {t.plural('share.members', group.memberCount)}
                  </Typography>
                </Box>
              </CardActionArea>
              <Box sx={{ pr: 1 }}>
                <IconButton icon="delete" label={t('admin.groups.delete', { name: group.name })} onClick={() => setRemoving(group)} />
              </Box>
            </Card>
          ))}
        </Box>
      )}
      {creating ? (
        <Dialog open onOpenChange={(open) => (open ? undefined : setCreating(false))} title={t('admin.groups.add')}>
          <Form action="/admin/groups" method="post" style={{ display: 'contents' }} options={{ preserveScroll: true, preserveState: true }} onSuccess={() => setCreating(false)}>
            {({ errors, processing }) => (
              <>
                <TextField name="name" label={t('admin.groups.name')} error={serverError(t, errors.name)} autoFocus required />
                <DialogActions>
                  <Button onClick={() => setCreating(false)}>{t('common.cancel')}</Button>
                  <Button type="submit" variant="filled" disabled={processing}>
                    {t('admin.groups.create')}
                  </Button>
                </DialogActions>
              </>
            )}
          </Form>
        </Dialog>
      ) : null}
      {removing ? (
        <Dialog
          open
          onOpenChange={(open) => (open ? undefined : setRemoving(null))}
          title={t('admin.groups.deleteTitle', { name: removing.name })}
          description={t('admin.groups.deleteBody')}
          actions={
            <>
              <Button onClick={() => setRemoving(null)}>{t('common.cancel')}</Button>
              <Button variant="danger" onClick={() => router.delete(`/admin/groups/${removing.id}`, { preserveScroll: true, onSuccess: () => setRemoving(null) })}>
                {t('admin.users.delete')}
              </Button>
            </>
          }
        />
      ) : null}
    </AdminPage>
  )
}
