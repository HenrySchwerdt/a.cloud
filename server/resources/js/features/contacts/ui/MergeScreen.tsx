import { Suspense, use, useReducer } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { Button, IconButton } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { Skeleton } from '@/ui/Skeleton'
import { loadDuplicates, loadView, type BookGroup } from '../data/viewCache'
import { displayName, fieldsOfView } from '../model/draft'
import { useContactActions } from '../state/actions'
import { useContacts, useSessionState } from '../state/context'
import { ContactAvatar } from './ContactAvatar'
import type { ContactView, ContactFields } from '@/types/api'

const MAX_ABSORB = 20

function uidOf(id: string): string {
  return id.slice(id.indexOf('/') + 1)
}

function Column({ fields, uid, view, title }: { fields: ContactFields; uid: string; view: ContactView | null; title?: string }) {
  const name = displayName(fields)
  return (
    <Box sx={{ flex: 1, minWidth: 0, p: 2, borderRadius: '12px', bgcolor: title ? 'primaryContainer.main' : 'surfaceContainer', color: title ? 'primaryContainer.contrastText' : 'text.primary' }}>
      {title ? <Typography sx={{ fontSize: 12, fontWeight: 500, mb: 1 }}>{title}</Typography> : null}
      <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', mb: 1 }}>
        <ContactAvatar name={name} seed={uid} size={36} photo={view?.hasPhoto ? { book: view.addressBookId, uid: view.uid, etag: view.etag } : null} />
        <Typography noWrap sx={{ fontWeight: 500, fontSize: 14 }}>{name}</Typography>
      </Box>
      {[fields.organization, ...fields.emails.map((entry) => entry.value), ...fields.phones.map((entry) => entry.value)].filter(Boolean).map((line) => (
        <Typography key={line} noWrap sx={{ fontSize: 13 }}>{line}</Typography>
      ))}
    </Box>
  )
}

function GroupCard({ entry, revision, onSkip }: { entry: BookGroup; revision: number; onSkip: () => void }) {
  const { t } = useContacts()
  const actions = useContactActions()
  const uids = entry.group.ids.map(uidOf)
  const views = use(Promise.all(uids.map((uid) => loadView(entry.book, uid, revision))))
  const known = views.flatMap((view) => (view ? [view] : []))
  const [keep, ...rest] = uids
  const merge = async () => {
    if (!keep) return
    await actions.merge(entry.book, keep, rest.slice(0, MAX_ABSORB), entry.group.suggestion)
  }
  return (
    <Box component="section" aria-label={t('con.merge.group')} sx={{ border: 1, borderColor: 'divider', borderRadius: '16px', p: 2, bgcolor: 'background.paper' }}>
      <Typography sx={{ fontSize: 13, color: 'text.secondary', mb: 1.5 }}>{t(`con.merge.reason.${entry.group.reason === 'email' || entry.group.reason === 'phone' ? entry.group.reason : 'name'}`)}</Typography>
      <Box sx={{ display: 'flex', gap: 1.5, flexDirection: { xs: 'column', md: 'row' }, alignItems: 'stretch' }}>
        {known.map((view) => <Column key={view.uid} fields={fieldsOfView(view)} uid={view.uid} view={view} />)}
        <Column fields={entry.group.suggestion} uid={keep ?? ''} view={known[0] ?? null} title={t('con.merge.result')} />
      </Box>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mt: 1.5 }}>
        <Button variant="text" onClick={onSkip}>{t('con.merge.skip')}</Button>
        <Button variant="filled" icon="check" onClick={() => void merge()}>{t('con.merge.do')}</Button>
      </Box>
    </Box>
  )
}

function Groups({ books, revision }: { books: readonly string[]; revision: number }) {
  const { t } = useContacts()
  const groups = use(loadDuplicates(books, revision))
  const [skipped, skip] = useReducer((set: ReadonlySet<string>, key: string) => new Set([...set, key]), new Set<string>())
  const shown = groups.filter((entry) => !skipped.has(entry.group.ids.join('|')))
  if (shown.length === 0) return <EmptyState illustration="users" title={t('con.merge.none')} body={t('con.merge.none.body')} role="status" />
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography sx={{ color: 'text.secondary', fontSize: 14 }} aria-live="polite">{t.plural('con.merge.count', shown.length)}</Typography>
      {shown.map((entry) => (
        <Suspense key={entry.group.ids.join('|')} fallback={<Skeleton height={140} radius={16} />}>
          <GroupCard entry={entry} revision={revision} onSkip={() => skip(entry.group.ids.join('|'))} />
        </Suspense>
      ))}
    </Box>
  )
}

export function MergeScreen({ book }: { book: string | null }) {
  const { t, go, books } = useContacts()
  const { revision } = useSessionState()
  const ids = book ? [book] : books.map((entry) => entry.id)
  return (
    <Box sx={{ maxWidth: 960, mx: 'auto', px: { xs: 2, sm: 3 }, pb: 6 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 1.5 }}>
        <IconButton icon="arrow_back" label={t('con.back')} onClick={() => go({ kind: 'list', label: null, book: null })} />
        <Typography component="h1" sx={{ fontSize: 22, fontWeight: 400 }}>{t('con.nav.merge')}</Typography>
      </Box>
      <Suspense fallback={<Skeleton height={200} radius={16} />}>
        <Groups books={ids} revision={revision} />
      </Suspense>
    </Box>
  )
}
