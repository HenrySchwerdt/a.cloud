import { useReducer } from 'react'
import { router } from '@inertiajs/react'
import type { AdminUser, DeletedAccountView, TeamFolderView } from '@/types/api'
import { useMailT } from '@/features/mail/light'
import { useFormat, useT } from '@/i18n'
import { Avatar } from '@/ui/Avatar'
import { Button, IconButton } from '@/ui/Button'
import { EmptyNote } from '@/ui/EmptyNote'
import { Menu } from '@/ui/Menu'
import { Meter } from '@/ui/Meter'
import { Page } from '@/ui/Page'
import { HOVER_ACTION, ROW_CLASS, Toolbar } from '@/ui/Toolbar'
import { openRow, useListKeys } from '@/ui/hooks/useListKeys'
import { TableCard } from '@/ui/TableCard'
import { SearchField, StatusChip, Tag } from '@/ui/kit'
import { useDebouncedCallback } from '@/ui/hooks/useDebouncedCallback'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/ui/shadcn/table'
import { noUserDialog, reduceUserDialog } from './adminDialogState'
import { DeletedAccounts } from './DeletedAccounts'
import { UserDialogs } from './UserDialogs'
import { MailIcon, ChevronLeftIcon, ChevronRightIcon, EllipsisVerticalIcon, PencilIcon, RotateCcwKeyIcon, Trash2Icon, UserPlusIcon } from 'lucide-react'

const PAGE_SIZE = 100

type Props = { users: AdminUser[]; query: string; offset: number; hasMore: boolean; deleted: DeletedAccountView[]; teams: TeamFolderView[] }

function Row({ user, onOpen }: { user: AdminUser; onOpen: (kind: 'edit' | 'reset' | 'delete') => void }) {
  const t = useT()
  const format = useFormat()
  const { used, quota } = user.usage
  const mailLabel = useMailT()('mail.admin.menu')
  return (
    <TableRow data-row tabIndex={-1} className={ROW_CLASS} onClick={(event) => openRow(event, () => onOpen('edit'))}>
      <TableCell>
        <div className="flex items-center gap-3">
          <Avatar name={user.displayName} id={user.id} size={28} />
          <div className="min-w-0">
            <p className="truncate text-base">{user.displayName}</p>
            <p className="truncate text-sm text-muted-foreground">{user.email ?? user.username}</p>
          </div>
        </div>
      </TableCell>
      <TableCell className="hidden text-muted-foreground md:table-cell">{user.username}</TableCell>
      <TableCell>{user.isAdmin ? <Tag strong>{t('admin.users.admin')}</Tag> : <Tag>{t('admin.users.member')}</Tag>}</TableCell>
      <TableCell>
        <StatusChip label={user.isDisabled ? t('admin.users.suspended') : t('admin.users.active')} signal={user.isDisabled ? 'red' : 'green'} />
      </TableCell>
      <TableCell className="hidden w-72 md:table-cell">
        <div className="flex items-center gap-2">
          {quota ? <Meter className="w-16 shrink-0" value={used / quota} label={t('admin.users.usageOf', { name: user.displayName })} /> : null}
          <span className="text-sm text-muted-foreground">{quota ? t('nav.storageUsedOf', { used: format.bytes(used), quota: format.bytes(quota) }) : format.bytes(used)}</span>
        </div>
      </TableCell>
      <TableCell className="hidden text-muted-foreground md:table-cell">{format.date(user.createdAt)}</TableCell>
      <TableCell className="w-12 text-right">
        <div className={HOVER_ACTION}>
        <Menu
          align="end"
          trigger={<IconButton icon={EllipsisVerticalIcon} label={t('admin.users.actions', { name: user.displayName })} />}
          entries={[
            { id: 'edit', label: t('admin.users.edit'), icon: PencilIcon, onSelect: () => onOpen('edit') },
            { id: 'reset', label: t('admin.users.resetPassword'), icon: RotateCcwKeyIcon, onSelect: () => onOpen('reset') },
            { id: 'mail', label: mailLabel, icon: MailIcon, onSelect: () => router.get('/admin/mail', { user: user.id }) },
            { kind: 'separator', id: 'sep' },
            { id: 'delete', label: t('admin.users.delete'), icon: Trash2Icon, danger: true, onSelect: () => onOpen('delete') },
          ]}
        />
        </div>
      </TableCell>
    </TableRow>
  )
}

export function UsersView({ users, query, offset, hasMore = false, deleted = [], teams = [] }: Props) {
  const t = useT()
  const format = useFormat()
  const [dialog, dispatch] = useReducer(reduceUserDialog, noUserDialog)
  const go = (q: string, nextOffset: number) =>
    router.get('/admin/users', { q: q || undefined, offset: nextOffset || undefined }, { preserveState: true, preserveScroll: true, replace: true, only: ['users', 'query', 'offset', 'hasMore'] })
  useListKeys('[data-slot=search-field] input')
  const search = useDebouncedCallback((value: string) => go(value.trim(), 0), 250)
  const add = (
    <Button variant="filled" icon={UserPlusIcon} onClick={() => dispatch({ type: 'open', dialog: { kind: 'create' } })}>
      {t('admin.users.add')}
    </Button>
  )
  return (
    <Page title={t('admin.users.title')} lead={t('admin.users.lead')}>
      <Toolbar label={t('admin.users.title')} end={add}>
        <div className="w-full max-w-80">
          <SearchField label={t('admin.users.search')} placeholder={t('admin.users.search')} defaultValue={query} onChange={search} />
        </div>
      </Toolbar>
      {users.length === 0 ? (
        <EmptyNote title={t('admin.users.empty.title')} action={query ? undefined : add}>
          {query ? t('admin.users.empty.search', { q: query }) : t('admin.users.empty.body')}
        </EmptyNote>
      ) : (
        <TableCard
          footer={
            <>
              <span className="mr-1 text-sm text-muted-foreground">{t('admin.users.range', { from: format.number(offset + 1), to: format.number(offset + users.length) })}</span>
              <IconButton icon={ChevronLeftIcon} label={t('common.previous')} disabled={offset === 0} onClick={() => go(query, Math.max(0, offset - PAGE_SIZE))} />
              <IconButton icon={ChevronRightIcon} label={t('common.next')} disabled={!hasMore} onClick={() => go(query, offset + PAGE_SIZE)} />
            </>
          }
        >
          <Table aria-label={t('admin.users.title')}>
            <TableHeader>
              <TableRow>
                <TableHead>{t('admin.users.col.name')}</TableHead>
                <TableHead className="hidden md:table-cell">{t('admin.users.col.username')}</TableHead>
                <TableHead>{t('admin.users.col.role')}</TableHead>
                <TableHead>{t('admin.users.col.status')}</TableHead>
                <TableHead className="hidden md:table-cell">{t('admin.users.col.storage')}</TableHead>
                <TableHead className="hidden md:table-cell">{t('admin.users.col.created')}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => (
                <Row key={user.id} user={user} onOpen={(kind) => dispatch({ type: 'open', dialog: { kind, user } })} />
              ))}
            </TableBody>
          </Table>
        </TableCard>
      )}
      <DeletedAccounts accounts={deleted} />
      <UserDialogs dialog={dialog} users={users} teams={teams} onClose={() => dispatch({ type: 'close' })} />
    </Page>
  )
}
