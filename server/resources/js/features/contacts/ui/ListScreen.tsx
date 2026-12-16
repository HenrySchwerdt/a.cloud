import { useReducer, useRef, useSyncExternalStore, type KeyboardEvent } from 'react'
import Box from '@mui/material/Box'
import MuiCheckbox from '@mui/material/Checkbox'
import Typography from '@mui/material/Typography'
import { useVirtualizer } from '@tanstack/react-virtual'
import type { ContactSummary } from '@/types/api'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { useDebounced } from '@/ui/hooks/useDebounced'
import { useElementSize } from '@/ui/hooks/useElementSize'
import { useLoadOnChange } from '@/ui/hooks/useLoadOnChange'
import { contactsApi } from '../data/contactsApi'
import { mergeLabels, usePendingLabels } from '../model/pendingLabels'
import { STARRED, listName } from '../model/display'
import { NONE, addMany, toggle, type Selection } from '../model/selection'
import type { ContactsView } from '../model/route'
import { useContactActions } from '../state/actions'
import { useContacts, useSessionState } from '../state/context'
import { indexFor } from '../state/index'
import { useSearchText } from '../state/query'
import { ContactRow } from './ContactRow'
import { rowMenu, selectionLabelEntries } from './listMenus'
import { LabelDialog } from './LabelDialog'
import { SelectionBar } from './SelectionBar'
import { columnsFor, RowFrame } from './Rows'
import { useListMerge } from './useListMerge'
import { FileUpIcon, PlusIcon, SearchIcon, UsersIcon } from 'lucide-react'

const ROW = 48
type ListView = Extract<ContactsView, { kind: 'list' }>

type State = { selection: Selection; anchor: number; newLabel: boolean }
type Action = { type: 'set'; selection: Selection } | { type: 'newLabel'; open: boolean } | { type: 'anchor'; index: number }

function reduce(state: State, action: Action): State {
  if (action.type === 'set') return { ...state, selection: action.selection }
  if (action.type === 'anchor') return { ...state, anchor: action.index }
  return { ...state, newLabel: action.open }
}

export function ListScreen({ view }: { view: ListView }) {
  const text = useDebounced(useSearchText().trim(), 200)
  const { revision } = useSessionState()
  const query = { book: view.book, q: text, label: view.label }
  return <ListBody key={`${query.book}|${query.q}|${query.label}`} query={query} revision={revision} />
}

function ListBody({ query, revision }: { query: { book: string | null; q: string; label: string | null }; revision: number }) {
  const { t, go, defaultBook, canWrite } = useContacts()
  const actions = useContactActions()
  const merge = useListMerge()
  const { meta } = useSessionState()
  const pending = usePendingLabels()
  const index = indexFor(query, contactsApi.list)
  const snap = useSyncExternalStore(index.subscribe, index.getSnapshot)
  const [state, dispatch] = useReducer(reduce, { selection: NONE, anchor: -1, newLabel: false })
  const scrollRef = useRef<HTMLDivElement>(null)
  const size = useElementSize(scrollRef)
  const columns = columnsFor(size.width)
  const total = snap.total ?? 0
  const virtualizer = useVirtualizer({ count: total, getScrollElement: () => scrollRef.current, estimateSize: () => ROW, overscan: 12 })
  const items = virtualizer.getVirtualItems()
  const first = items[0]?.index ?? 0
  const last = items[items.length - 1]?.index ?? 30
  useLoadOnChange(String(revision), () => index.refresh())
  useLoadOnChange(`${first}:${last}`, () => index.ensure(first, last + 20))

  const { selection } = state
  const selecting = selection.size > 0
  const known = mergeLabels((meta?.labels ?? snap.labels).map((entry) => entry.name).filter((name) => name !== STARRED), pending)
  const targets = [...selection.values()]
  const writable = targets.every((target) => canWrite(target.addressBookId))
  const open = (contact: ContactSummary) => go({ kind: 'detail', book: contact.addressBookId, uid: contact.uid })
  const edit = (contact: ContactSummary) => go({ kind: 'edit', book: contact.addressBookId, uid: contact.uid })
  const clear = () => dispatch({ type: 'set', selection: NONE })
  const selectAll = async () => dispatch({ type: 'set', selection: addMany(selection, await index.loadAll()) })
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    const row = event.target instanceof HTMLElement ? event.target.closest('[role="listitem"]') : null
    const sibling = event.key === 'ArrowDown' ? row?.nextElementSibling : row?.previousElementSibling
    const link = sibling?.getElementsByTagName('a')[0]
    if (!link) return
    event.preventDefault()
    link.focus()
  }
  const title = query.q ? t.plural('con.title.results', total) : query.label ? `${query.label === STARRED ? t('con.starred') : query.label} (${total})` : t('con.title.all', { n: total })

  if (snap.total === 0 && !query.q && !query.label) {
    return (
      <EmptyState
        icon={UsersIcon}
        title={t('con.empty.title')}
        body={t('con.empty.body')}
        action={
          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center' }}>
            <Button variant="filled" icon={PlusIcon} onClick={() => go({ kind: 'new', book: query.book ?? defaultBook })}>{t('con.create')}</Button>
            <Button variant="neutral" icon={FileUpIcon} onClick={() => go({ kind: 'import', book: query.book })}>{t('con.import')}</Button>
          </Box>
        }
      />
    )
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      {selecting ? (
        <SelectionBar
          count={selection.size}
          total={snap.total}
          allSelected={snap.total !== null && selection.size >= snap.total}
          labelEntries={selectionLabelEntries({ t, selection, known, onToggle: (name, on) => void actions.relabel(targets, on ? [name] : [], on ? [] : [name], t('con.labelApplied')), onNew: () => dispatch({ type: 'newLabel', open: true }) })}
          canMerge={selection.size > 1 && writable}
          canWrite={writable}
          onClear={clear}
          onSelectAll={() => void selectAll()}
          onExport={() => actions.exportSelection(targets)}
          onMerge={() => void merge(targets).then(clear)}
          onDelete={() => void actions.remove(targets).then(clear)}
        />
      ) : (
        <Typography component="h1" variant="h4" sx={{ px: 2, pt: 1.5, pb: 1, minHeight: 40 }}>{snap.total === null ? ' ' : title}</Typography>
      )}
      {snap.truncated ? <Typography role="note" sx={{ px: 2, pb: 1, fontSize: 13, color: 'text.secondary' }}>{t('con.truncated', { n: total })}</Typography> : null}
      {columns === 'narrow' ? null : (
        <Box sx={{ borderBottom: 1, borderColor: 'divider', color: 'text.secondary', fontSize: 12, fontWeight: 500, letterSpacing: '0.3px' }}>
          <RowFrame columns={columns} height={36}>
            <MuiCheckbox
              size="small"
              checked={selecting}
              indeterminate={selecting && snap.total !== null && selection.size < snap.total}
              onChange={() => (selecting ? clear() : void selectAll())}
              slotProps={{ input: { 'aria-label': t('con.selection.toggleAll') } }}
              sx={{ m: 0, p: 0.75 }}
            />
            <span>{t('con.col.name')}</span>
            <span>{t('con.col.email')}</span>
            <span>{t('con.col.phone')}</span>
            {columns === 'wide' ? <><span>{t('con.col.company')}</span><span>{t('con.col.labels')}</span></> : null}
            <span />
          </RowFrame>
        </Box>
      )}
      {snap.total === 0 ? (
        <EmptyState icon={SearchIcon} title={t('con.noResults')} body={query.q ? t('con.noResults.body', { q: query.q }) : undefined} role="status" />
      ) : (
        <Box ref={scrollRef} role="list" aria-label={t('con.list.label')} aria-busy={snap.total === null} onKeyDown={move} sx={{ flex: 1, minHeight: 0, overflowY: 'auto', position: 'relative' }}>
          <Box sx={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
            {items.map((item) => {
              const contact = index.itemAt(item.index)
              return (
                <Box key={item.key} sx={{ position: 'absolute', top: 0, left: 0, right: 0, height: ROW, transform: `translateY(${item.start}px)` }}>
                  <ContactRow
                    contact={contact}
                    columns={columns}
                    selected={contact ? selection.has(contact.id) : false}
                    selecting={selecting}
                    tabIndex={item.index === first ? 0 : -1}
                    onOpen={open}
                    onEdit={edit}
                    onStar={(entry) => void actions.setFavorite(entry, !entry.isFavorite)}
                    canWrite={canWrite(contact?.addressBookId ?? '')}
                    onToggle={(entry) => dispatch({ type: 'set', selection: toggle(selection, entry) })}
                    menu={(entry) => rowMenu({ t, entry, canWrite: canWrite(entry.addressBookId), onEdit: edit, onExport: (target) => actions.exportSelection([target]), onDelete: (target) => void actions.remove([target]), name: listName(entry) })}
                  />
                </Box>
              )
            })}
          </Box>
        </Box>
      )}
      <LabelDialog
        open={state.newLabel}
        title={t('con.label.new')}
        initial=""
        confirm={t('con.label.apply')}
        taken={known}
        onClose={() => dispatch({ type: 'newLabel', open: false })}
        onSubmit={(name) => {
          dispatch({ type: 'newLabel', open: false })
          void actions.relabel(targets, [name], [], t('con.labelApplied'))
        }}
      />
    </Box>
  )
}
