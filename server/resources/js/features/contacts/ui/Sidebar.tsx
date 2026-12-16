import { useReducer } from 'react'
import { router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import List from '@mui/material/List'
import Typography from '@mui/material/Typography'
import { IconButton } from '@/ui/Button'
import { Menu } from '@/ui/Menu'
import { STARRED } from '../model/display'
import { hrefOf } from '../model/route'
import { setSearchText } from '../state/query'
import { contactsApi } from '../data/contactsApi'
import { addPendingLabel, mergeLabels, removePendingLabel, usePendingLabels } from '../model/pendingLabels'
import { useContactActions } from '../state/actions'
import { useContacts, useSessionState } from '../state/context'
import { BookShareDialog } from './BookShareDialog'
import { ConfirmDialog } from './ConfirmDialog'
import { LabelDialog } from './LabelDialog'
import { NavRow } from './NavRow'
import { Icon, type LucideIcon } from '@/ui/Icon'
import { BookUserIcon, EllipsisVerticalIcon, FileUpIcon, PlusIcon, SparklesIcon, StarIcon, TagIcon, UserIcon, UsersIcon } from 'lucide-react'

type Dialog = { kind: 'none' } | { kind: 'share'; id: string } | { kind: 'newLabel' } | { kind: 'renameLabel' | 'deleteLabel' | 'renameBook' | 'deleteBook'; name: string; id?: string } | { kind: 'newBook' }
const NONE: Dialog = { kind: 'none' }

function Heading({ title, add, addLabel }: { title: string; add: () => void; addLabel: string }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', px: 2, mt: 2, mb: 0.5 }}>
      <Typography component="h2" sx={{ flex: 1, fontSize: 12, fontWeight: 500, letterSpacing: '0.3px', color: 'text.secondary', textTransform: 'uppercase' }}>{title}</Typography>
      <IconButton small icon={PlusIcon} label={addLabel} onClick={add} />
    </Box>
  )
}

export function Sidebar() {
  const { t, go, view, books } = useContacts()
  const actions = useContactActions()
  const { meta } = useSessionState()
  const pending = usePendingLabels()
  const [dialog, setDialog] = useReducer((_: Dialog, next: Dialog) => next, NONE)
  const counts = new Map((meta?.labels ?? []).map((label) => [label.name, label.count]))
  const labels = mergeLabels([...counts.keys()].filter((name) => name !== STARRED), pending)
  const activeLabel = view.kind === 'list' ? view.label : null
  const activeBook = view.kind === 'list' ? view.book : null
  const reloadBooks = () => router.reload({ only: ['books'] })
  const icon = (name: LucideIcon) => <Icon icon={name} size={20} />
  const close = () => setDialog(NONE)
  const open = (view: Parameters<typeof go>[0]) => {
    setSearchText('')
    go(view)
  }
  const labelNames = labels
  const sharing = dialog.kind === 'share' ? books.find((book) => book.id === dialog.id) : undefined

  return (
    <Box component="nav" aria-label={t('con.nav.label')} sx={{ py: 1, overflowY: 'auto' }}>
      <List disablePadding>
        <NavRow icon={icon(BookUserIcon)} label={t('con.nav.all')} count={meta?.total ?? null} active={view.kind === 'list' && !activeLabel && !activeBook} onClick={() => open({ kind: 'list', label: null, book: null })} href="/contacts" />
        <NavRow icon={icon(StarIcon)} label={t('con.starred')} active={activeLabel === STARRED} onClick={() => open({ kind: 'list', label: STARRED, book: null })} href={hrefOf({ kind: 'list', label: STARRED, book: null })} />
        <NavRow icon={icon(SparklesIcon)} label={t('con.nav.merge')} active={view.kind === 'merge'} onClick={() => go({ kind: 'merge', book: null })} href={hrefOf({ kind: 'merge', book: null })} />
        <NavRow icon={icon(FileUpIcon)} label={t('con.nav.import')} active={view.kind === 'import'} onClick={() => go({ kind: 'import', book: null })} href={hrefOf({ kind: 'import', book: null })} />
      </List>
      <Heading title={t('con.nav.labels')} addLabel={t('con.label.new')} add={() => setDialog({ kind: 'newLabel' })} />
      <List disablePadding aria-label={t('con.nav.labels')}>
        {labels.map((name) => (
          <NavRow
            key={name}
            icon={icon(TagIcon)}
            label={name}
            count={counts.get(name) ?? 0}
            active={activeLabel === name}
            onClick={() => open({ kind: 'list', label: name, book: null })}
            href={hrefOf({ kind: 'list', label: name, book: null })}
            trailing={
              <Menu
                align="end"
                trigger={<IconButton small icon={EllipsisVerticalIcon} label={t('con.moreFor', { name })} />}
                entries={[
                  { id: 'rename', label: t('con.label.rename'), onSelect: () => setDialog({ kind: 'renameLabel', name }) },
                  { id: 'delete', label: t('con.label.delete'), danger: true, onSelect: () => setDialog({ kind: 'deleteLabel', name }) },
                ]}
              />
            }
          />
        ))}
      </List>
      <Heading title={t('con.nav.books')} addLabel={t('con.book.new')} add={() => setDialog({ kind: 'newBook' })} />
      <List disablePadding aria-label={t('con.nav.books')}>
        {books.map((book) => (
          <NavRow
            key={book.id}
            icon={icon(book.owner ? UsersIcon : UserIcon)}
            label={book.owner ? t('con.book.owner', { name: book.name, owner: book.owner }) : book.name}
            active={activeBook === book.id}
            onClick={() => open({ kind: 'list', label: null, book: book.id })}
            href={hrefOf({ kind: 'list', label: null, book: book.id })}
            trailing={
              <Menu
                align="end"
                trigger={<IconButton small icon={EllipsisVerticalIcon} label={t('con.moreFor', { name: book.name })} />}
                entries={[
                  ...(book.rights.mayAdmin ? [{ id: 'share', label: t('con.share'), onSelect: () => setDialog({ kind: 'share', id: book.id }) }] : []),
                  ...(book.rights.mayAdmin ? [{ id: 'rename', label: t('con.book.rename'), onSelect: () => setDialog({ kind: 'renameBook', name: book.name, id: book.id }) }] : []),
                  { id: 'export', label: t('con.export.book'), onSelect: () => actions.exportContacts(book.id) },
                  ...(book.rights.mayDelete && !book.isDefault ? [{ id: 'delete', label: t('con.book.delete'), danger: true, onSelect: () => setDialog({ kind: 'deleteBook', name: book.name, id: book.id }) }] : []),
                ]}
              />
            }
          />
        ))}
      </List>

      <LabelDialog
        open={dialog.kind === 'newLabel' || dialog.kind === 'renameLabel'}
        title={dialog.kind === 'renameLabel' ? t('con.label.rename') : t('con.label.new')}
        initial={dialog.kind === 'renameLabel' ? dialog.name : ''}
        confirm={dialog.kind === 'renameLabel' ? t('con.save') : t('con.label.create')}
        taken={labelNames}
        onClose={close}
        onSubmit={(name) => {
          const from = dialog.kind === 'renameLabel' ? dialog.name : null
          close()
          if (from === null) {
            addPendingLabel(pending, name)
            go({ kind: 'list', label: name, book: null })
            return
          }
          if (counts.has(from)) void actions.renameLabel(from, name)
          removePendingLabel(pending, from)
          addPendingLabel(pending.filter((entry) => entry !== from), name)
        }}
      />
      <ConfirmDialog
        open={dialog.kind === 'deleteLabel'}
        title={t('con.label.delete')}
        body={t('con.label.deleteBody', { name: dialog.kind === 'deleteLabel' ? dialog.name : '' })}
        confirm={t('con.delete')}
        onClose={close}
        onConfirm={() => {
          if (dialog.kind !== 'deleteLabel') return
          const { name } = dialog
          close()
          removePendingLabel(pending, name)
          void actions.deleteLabel(name)
          if (activeLabel === name) go({ kind: 'list', label: null, book: null }, true)
        }}
      />
      <LabelDialog
        open={dialog.kind === 'newBook' || dialog.kind === 'renameBook'}
        title={dialog.kind === 'renameBook' ? t('con.book.rename') : t('con.book.new')}
        fieldLabel={t('con.book.name')}
        initial={dialog.kind === 'renameBook' ? dialog.name : ''}
        confirm={dialog.kind === 'renameBook' ? t('con.save') : t('con.label.create')}
        taken={books.map((book) => book.name)}
        onClose={close}
        onSubmit={(name) => {
          const target = dialog.kind === 'renameBook' ? dialog.id : undefined
          close()
          const done = target ? contactsApi.renameBook(target, name) : contactsApi.createBook(name)
          void done.then(reloadBooks, actions.failure)
        }}
      />
      {sharing ? <BookShareDialog book={sharing} onClose={close} /> : null}
      <ConfirmDialog
        open={dialog.kind === 'deleteBook'}
        title={t('con.book.delete')}
        body={t('con.book.deleteBody', { name: dialog.kind === 'deleteBook' ? dialog.name : '' })}
        confirm={t('con.delete')}
        onClose={close}
        onConfirm={() => {
          const target = dialog.kind === 'deleteBook' ? dialog.id : undefined
          close()
          if (!target) return
          void contactsApi.deleteBook(target).then(() => {
            reloadBooks()
            go({ kind: 'list', label: null, book: null }, true)
          }, actions.failure)
        }}
      />
    </Box>
  )
}
