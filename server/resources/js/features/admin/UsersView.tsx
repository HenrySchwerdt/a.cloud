import { useReducer } from 'react'
import { router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import InputBase from '@mui/material/InputBase'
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
import { Icon } from '@/ui/Icon'
import { Menu } from '@/ui/Menu'
import { ProgressBar } from '@/ui/ProgressBar'
import { useDebouncedCallback } from '@/ui/hooks/useDebouncedCallback'
import { AdminPage } from './AdminPage'
import { noUserDialog, reduceUserDialog } from './adminDialogState'
import { DeletedAccounts } from './DeletedAccounts'
import { UserDialogs } from './UserDialogs'

const PAGE_SIZE = 100
const headSx = { fontWeight: 450, color: 'text.secondary', height: 48, py: 0 } as const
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
        <Chip size="small" label={user.isAdmin ? t('admin.users.admin') : t('admin.users.member')} sx={{ height: 24, ...(user.isAdmin ? { backgroundColor: 'primaryContainer.main', color: 'primaryContainer.contrastText' } : { backgroundColor: 'surfaceContainer' }) }} />
      </TableCell>
      <TableCell sx={cellSx}>
        <Chip size="small" label={user.isDisabled ? t('admin.users.suspended') : t('admin.users.active')} sx={{ height: 24, backgroundColor: user.isDisabled ? 'errorContainer.main' : 'surfaceContainer', color: user.isDisabled ? 'errorContainer.contrastText' : 'success.main' }} />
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
          trigger={<IconButton icon="more_vert" label={t('admin.users.actions', { name: user.displayName })} />}
          entries={[
            { id: 'edit', label: t('admin.users.edit'), icon: 'edit', onSelect: () => onOpen('edit') },
            { id: 'reset', label: t('admin.users.resetPassword'), icon: 'lock_reset', onSelect: () => onOpen('reset') },
            { kind: 'separator', id: 'sep' },
            { id: 'delete', label: t('admin.users.delete'), icon: 'delete', danger: true, onSelect: () => onOpen('delete') },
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
        <Button variant="filled" icon="person_add" onClick={() => dispatch({ type: 'open', dialog: { kind: 'create' } })}>
          {t('admin.users.add')}
        </Button>
      }
    >
      <Paper elevation={0} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, height: 48, px: 2, mb: 2, maxWidth: 420, borderRadius: '24px', backgroundColor: 'surfaceContainerHigh' }}>
        <Icon name="search" size={20} sx={{ color: 'text.secondary' }} />
        <InputBase fullWidth type="search" defaultValue={query} placeholder={t('admin.users.search')} slotProps={{ input: { 'aria-label': t('admin.users.search') } }} onChange={(event) => search(event.target.value)} />
      </Paper>
      {users.length === 0 ? (
        <EmptyState illustration="users" title={t('admin.users.empty.title')} body={query ? t('admin.users.empty.search', { q: query }) : t('admin.users.empty.body')} />
      ) : (
        <Paper variant="outlined" sx={{ borderRadius: '12px', overflow: 'hidden', borderColor: 'divider' }}>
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
            <IconButton icon="chevron_left" label={t('common.previous')} disabled={offset === 0} onClick={() => go(query, Math.max(0, offset - PAGE_SIZE))} />
            <IconButton icon="chevron_right" label={t('common.next')} disabled={!hasMore} onClick={() => go(query, offset + PAGE_SIZE)} />
          </Box>
        </Paper>
      )}
      <DeletedAccounts accounts={deleted} />
      <UserDialogs dialog={dialog} users={users} teams={teams} onClose={() => dispatch({ type: 'close' })} />
    </AdminPage>
  )
}
