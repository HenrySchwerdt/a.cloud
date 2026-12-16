import { useReducer, useState } from 'react'
import type { ContactView } from '@/types/api'
import { Button } from '@/ui/Button'
import { contactsApi } from '../data/contactsApi'
import { changedKeys, cleanFields, fieldsOfView, hasChanges, isBlank, patchOf } from '../model/draft'
import { editorReducer, initialEditor } from '../model/editorState'
import { listView } from '../model/route'
import { useContactActions } from '../state/actions'
import { useContacts } from '../state/context'
import { EditForm } from './EditForm'
import { Missing } from './Missing'
import { ScreenHeader } from './ScreenHeader'

type Props = { book: string; contact: ContactView | null }

export function EditScreen({ book, contact }: Props) {
  const { view } = useContacts()
  if (view.kind === 'edit' && !contact) return <Missing />
  return <Editor key={contact?.etag ?? 'new'} book={book} view={contact} />
}

function Editor({ book, view }: { book: string; view: ContactView | null }) {
  const { t, go } = useContacts()
  const actions = useContactActions()
  const [state, dispatch] = useReducer(editorReducer, view, (initial) => initialEditor(initial))
  const [saving, setSaving] = useState(false)
  const dirty = view ? hasChanges(state.base, state.fields, state.photo) : !isBlank(state.fields) || state.photo !== undefined
  const close = (replace = false) => go(view ? { kind: 'detail', book, uid: view.uid } : listView(), replace)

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
      if (result) close(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      className="flex min-h-full flex-col"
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
    >
      <ScreenHeader
        title={view ? t('con.editTitle') : t('con.newTitle')}
        back={() => close()}
        actions={
          <>
            <Button variant="outlined" onClick={() => close()}>{t('con.cancel')}</Button>
            <Button variant="filled" type="submit" disabled={!dirty || saving}>{state.conflict ? t('con.save.anyway') : t('con.save')}</Button>
          </>
        }
      />
      {state.conflict ? (
        <div role="alert" className="mx-6 mt-4 flex max-w-180 flex-col gap-1 rounded-md border border-destructive p-3 text-sm">
          <p className="font-medium">{t('con.conflict.title')}</p>
          <p className="text-muted-foreground">{t('con.conflict.body')}</p>
          <div>
            <Button variant="outlined" compact onClick={() => close(true)}>{t('con.conflict.discard')}</Button>
          </div>
        </div>
      ) : null}
      <EditForm state={state} dispatch={dispatch} view={view} />
    </form>
  )
}
