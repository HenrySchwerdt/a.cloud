import { Suspense, use, useReducer, useState } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ContactView } from '@/types/api'
import { Button, IconButton } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { Skeleton } from '@/ui/Skeleton'
import { contactsApi } from '../data/contactsApi'
import { loadView } from '../data/viewCache'
import { changedKeys, cleanFields, fieldsOfView, hasChanges, isBlank, patchOf } from '../model/draft'
import { editorReducer, initialEditor } from '../model/editorState'
import { useContactActions } from '../state/actions'
import { useContacts, useSessionState } from '../state/context'
import { EditForm } from './EditForm'
import { CircleAlertIcon, XIcon } from 'lucide-react'

type Props = { book: string; uid: string | null }

export function EditScreen({ book, uid }: Props) {
  const [frozen] = useState(useSessionState().revision)
  if (uid === null) return <Editor key="new" book={book} view={null} />
  return (
    <Suspense fallback={<Box sx={{ maxWidth: 720, mx: 'auto', p: 3 }}><Skeleton height={320} radius={16} /></Box>}>
      <Loaded book={book} uid={uid} revision={frozen} />
    </Suspense>
  )
}

function Loaded({ book, uid, revision }: { book: string; uid: string; revision: number }) {
  const view = use(loadView(book, uid, revision))
  const { t, go } = useContacts()
  if (!view) return <EmptyState icon={CircleAlertIcon} title={t('con.notFound')} action={<Button variant="filled" onClick={() => go({ kind: 'list', label: null, book: null })}>{t('con.back')}</Button>} role="alert" />
  return <Editor key={view.uid} book={book} view={view} />
}

function Editor({ book, view }: { book: string; view: ContactView | null }) {
  const { t, go } = useContacts()
  const actions = useContactActions()
  const [state, dispatch] = useReducer(editorReducer, view, (initial) => initialEditor(initial))
  const [saving, setSaving] = useState(false)
  const dirty = view ? hasChanges(state.base, state.fields, state.photo) : !isBlank(state.fields) || state.photo !== undefined
  const close = () => (view ? go({ kind: 'detail', book, uid: view.uid }) : go({ kind: 'list', label: null, book: null }))

  const save = async () => {
    if (saving || !dirty) return
    setSaving(true)
    try {
      if (!view) {
        const created = await actions.create(book, cleanFields(state.fields), state.photo ?? undefined)
        if (created) go({ kind: 'detail', book: created.addressBookId, uid: created.uid }, true)
        return
      }
      const result = await actions.update(book, view.uid, patchOf(state.base, state.fields, state.photo), state.etag)
      if (result === 'stale') {
        const fresh = await contactsApi.get(book, view.uid)
        dispatch({ type: 'conflict', etag: fresh.etag, changed: changedKeys(state.base, fieldsOfView(fresh)) })
        return
      }
      if (result) go({ kind: 'detail', book, uid: view.uid }, true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Box
      component="form"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
          event.preventDefault()
          void save()
        }
      }}
      sx={{ maxWidth: 760, mx: 'auto', px: { xs: 2, sm: 3 }, pb: 8 }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 1.5, position: 'sticky', top: 0, zIndex: 2, bgcolor: 'background.default' }}>
        <IconButton icon={XIcon} label={t('con.cancel')} onClick={close} />
        <Typography component="h1" variant="h4" sx={{ flex: 1 }}>{view ? t('con.editTitle') : t('con.newTitle')}</Typography>
        <Button variant="filled" type="submit" disabled={!dirty || saving}>{state.conflict ? t('con.save.anyway') : t('con.save')}</Button>
      </Box>
      {state.conflict ? (
        <Box role="alert" sx={{ mb: 2, p: 2, borderRadius: 2, bgcolor: 'errorContainer.main', color: 'errorContainer.contrastText' }}>
          <Typography sx={{ fontWeight: 500, fontSize: 14 }}>{t('con.conflict.title')}</Typography>
          <Typography sx={{ fontSize: 14 }}>{t('con.conflict.body')}</Typography>
          <Box sx={{ mt: 1, display: 'flex', gap: 1 }}>
            <Button variant="text" onClick={() => go({ kind: 'detail', book, uid: view?.uid ?? '' }, true)}>{t('con.conflict.discard')}</Button>
          </Box>
        </Box>
      ) : null}
      <EditForm state={state} dispatch={dispatch} view={view} />
    </Box>
  )
}
