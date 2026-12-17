import { useState } from 'react'
import { Form, Link, router } from '@inertiajs/react'
import type { GroupView } from '@/types/api'
import { useT } from '@/i18n'
import { serverError } from '@/i18n/serverErrors'
import { Button, IconButton } from '@/ui/Button'
import { Dialog, DialogActions } from '@/ui/Dialog'
import { Empty } from '@/ui/Empty'
import { TextField } from '@/ui/Fields'
import { Icon } from '@/ui/Icon'
import { Page } from '@/ui/Page'
import { HOVER_ACTION, Toolbar } from '@/ui/Toolbar'
import { SignalIcon } from '@/ui/kit'
import { Trash2Icon, UserPlusIcon, UsersRoundIcon } from 'lucide-react'

export function GroupsView({ groups }: { groups: GroupView[] }) {
  const t = useT()
  const [creating, setCreating] = useState(false)
  const [removing, setRemoving] = useState<GroupView | null>(null)
  const add = (
    <Button variant="filled" icon={UserPlusIcon} onClick={() => setCreating(true)}>
      {t('admin.groups.add')}
    </Button>
  )
  return (
    <Page title={t('admin.groups.title')} lead={t('admin.groups.lead')}>
      <Toolbar label={t('admin.groups.title')} end={add}>
        <span className="text-sm text-muted-foreground">{t.plural('admin.groups.count', groups.length)}</span>
      </Toolbar>
      {groups.length === 0 ? (
        <Empty layout="note" title={t('admin.groups.empty.title')} action={add}>
          {t('admin.groups.empty.body')}
        </Empty>
      ) : (
        <ul aria-label={t('admin.groups.title')} className="overflow-hidden rounded-md border border-border">
          {groups.map((group) => (
            <li key={group.id} className="group flex items-center border-b border-border pr-1 last:border-0 hover:bg-sidebar">
              <Link href={`/admin/groups/${group.id}`} className="flex min-h-row min-w-0 flex-1 items-center gap-3 px-3 no-underline">
                <SignalIcon signal="indigo">
                  <Icon icon={UsersRoundIcon} size={16} />
                </SignalIcon>
                <span className="min-w-0 flex-1 truncate text-base">{group.name}</span>
                <span className="text-sm text-muted-foreground">{t.plural('share.members', group.memberCount)}</span>
              </Link>
              <div className={HOVER_ACTION}>
                <IconButton icon={Trash2Icon} label={t('admin.groups.delete', { name: group.name })} onClick={() => setRemoving(group)} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {creating ? (
        <Dialog open onOpenChange={(open) => (open ? undefined : setCreating(false))} title={t('admin.groups.add')} description={t('admin.groups.createBody')}>
          <Form action="/admin/groups" method="post" className="grid gap-3" options={{ preserveScroll: true, preserveState: true }} onSuccess={() => setCreating(false)}>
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
    </Page>
  )
}
