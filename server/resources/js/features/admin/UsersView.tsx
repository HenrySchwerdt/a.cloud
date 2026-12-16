import { useReducer } from 'react'
import { router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import { StatusChip } from '@/ui/kit'
import { SearchField } from '@/ui/kit'
import Paper from '@mui/material/Paper'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import type { AdminUser, DeletedAccountView, TeamFolderView } from '@/types/api'
import { useFormat, useT } from '@/i18n'
import { Avatar } from '@/ui/Avatar'
import { Button, IconButton } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { Menu } from '@/ui/Menu'
import { ProgressBar } from '@/ui/ProgressBar'
import { useDebouncedCallback } from '@/ui/hooks/useDebouncedCallback'
import { AdminPage } from './AdminPage'
import { noUserDialog, reduceUserDialog } from './adminDialogState'
import { DeletedAccounts } from './DeletedAccounts'
import { UserDialogs } from './UserDialogs'
import { ChevronLeftIcon, ChevronRightIcon, EllipsisVerticalIcon, PencilIcon, RotateCcwKeyIcon, Trash2Icon, UserPlusIcon, UsersIcon } from 'lucide-react'

const PAGE_SIZE = 100
const headSx = { fontWeight: 450, color: 'text.secondary', height: 40, py: 0 } as const
const cellSx = { py: 1.25 } as const
const narrow = { display: { xs: 'none', md: 'table-cell' } } as const

type Props = { users: AdminUser[]; query: string; offset: number; hasMore: boolean; deleted: DeletedAccountView[]; teams: TeamFolderView[] }

function Row({ user, onOpen }: { user: AdminUser; onOpen: (kind: 'edit' | 'reset' | 'delete') => void }) {
  const t = useT()
  const format = useFormat()
  const { used, quota } = user.usage
  return (
    <TableRow hover>
      <TableCell sx={cellSx}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Avatar name={user.displayName} id={user.id} size={36} />
          <Box>
            <Typography variant="body1">{user.displayName}</Typography>
            <Typography variant="body2" color="text.secondary">
              {user.email ?? user.username}
            </Typography>
          </Box>
        </Box>
      </TableCell>
      <TableCell sx={{ ...cellSx, ...narrow }}>{user.username}</TableCell>
      <TableCell sx={cellSx}>
        <StatusChip label={user.isAdmin ? t('admin.users.admin') : t('admin.users.member')} tone={user.isAdmin ? 'primary' : 'neutral'} />
      </TableCell>
      <TableCell sx={cellSx}>
        <StatusChip label={user.isDisabled ? t('admin.users.suspended') : t('admin.users.active')} tone={user.isDisabled ? 'error' : 'success'} />
      </TableCell>
      <TableCell sx={{ ...cellSx, ...narrow }}>
        <Box sx={{ width: 160 }}>
          {quota ? <ProgressBar value={used / quota} tone="meter" label={t('admin.users.usageOf', { name: user.displayName })} /> : null}
          <Typography variant="body2" color="text.secondary">
            {quota ? t('nav.storageUsedOf', { used: format.bytes(used), quota: format.bytes(quota) }) : format.bytes(used)}
          </Typography>
        </Box>
      </TableCell>
      <TableCell sx={{ ...cellSx, ...narrow }}>{format.date(user.createdAt)}</TableCell>
      <TableCell sx={cellSx} align="right">
        <Menu
          align="end"
          trigger={<IconButton icon={EllipsisVerticalIcon} label={t('admin.users.actions', { name: user.displayName })} />}
          entries={[
            { id: 'edit', label: t('admin.users.edit'), icon: PencilIcon, onSelect: () => onOpen('edit') },
            { id: 'reset', label: t('admin.users.resetPassword'), icon: RotateCcwKeyIcon, onSelect: () => onOpen('reset') },
            { kind: 'separator', id: 'sep' },
            { id: 'delete', label: t('admin.users.delete'), icon: Trash2Icon, danger: true, onSelect: () => onOpen('delete') },
          ]}
        />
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
  const search = useDebouncedCallback((value: string) => go(value.trim(), 0), 250)
  return (
    <AdminPage
      title={t('admin.users.title')}
      lead={t('admin.users.lead')}
      actions={
        <Button variant="filled" icon={UserPlusIcon} onClick={() => dispatch({ type: 'open', dialog: { kind: 'create' } })}>
          {t('admin.users.add')}
        </Button>
      }
    >
      <Box sx={{ mb: 2, maxWidth: 420 }}>
        <SearchField label={t('admin.users.search')} placeholder={t('admin.users.search')} defaultValue={query} onChange={search} />
      </Box>
      {users.length === 0 ? (
        <EmptyState icon={UsersIcon} title={t('admin.users.empty.title')} body={query ? t('admin.users.empty.search', { q: query }) : t('admin.users.empty.body')} />
      ) : (
        <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden', borderColor: 'divider' }}>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell sx={headSx}>{t('admin.users.col.name')}</TableCell>
                  <TableCell sx={{ ...headSx, ...narrow }}>{t('admin.users.col.username')}</TableCell>
                  <TableCell sx={headSx}>{t('admin.users.col.role')}</TableCell>
                  <TableCell sx={headSx}>{t('admin.users.col.status')}</TableCell>
                  <TableCell sx={{ ...headSx, ...narrow }}>{t('admin.users.col.storage')}</TableCell>
                  <TableCell sx={{ ...headSx, ...narrow }}>{t('admin.users.col.created')}</TableCell>
                  <TableCell sx={headSx} />
                </TableRow>
              </TableHead>
              <TableBody>
                {users.map((user) => (
                  <Row key={user.id} user={user} onOpen={(kind) => dispatch({ type: 'open', dialog: { kind, user } })} />
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 1, px: 2, height: 52, borderTop: '1px solid', borderColor: 'divider' }}>
            <Typography variant="body2" color="text.secondary" sx={{ mr: 1 }}>
              {t('admin.users.range', { from: format.number(offset + 1), to: format.number(offset + users.length) })}
            </Typography>
            <IconButton icon={ChevronLeftIcon} label={t('common.previous')} disabled={offset === 0} onClick={() => go(query, Math.max(0, offset - PAGE_SIZE))} />
            <IconButton icon={ChevronRightIcon} label={t('common.next')} disabled={!hasMore} onClick={() => go(query, offset + PAGE_SIZE)} />
          </Box>
        </Paper>
      )}
      <DeletedAccounts accounts={deleted} />
      <UserDialogs dialog={dialog} users={users} teams={teams} onClose={() => dispatch({ type: 'close' })} />
    </AdminPage>
  )
}
