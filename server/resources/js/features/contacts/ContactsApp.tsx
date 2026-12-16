import { Suspense, lazy, useState } from 'react'
import { createPortal } from 'react-dom'
import Box from '@mui/material/Box'
import type { AddressBookView } from '@/types/api'
import { NAV_SLOT, useSlot } from '@/ui/hooks/slot'
import { useHotkeys } from '@/ui/hooks/useHotkeys'
import { useLoadOnChange } from '@/ui/hooks/useLoadOnChange'
import { contactsApi } from './data/contactsApi'
import { viewOf } from './model/route'
import { useContactActions } from './state/actions'
import { ContactsProvider, useContacts } from './state/context'
import { ContactsSession } from './state/session'
import { ListScreen } from './ui/ListScreen'
import { Sidebar } from './ui/Sidebar'

const DetailScreen = lazy(() => import('./ui/DetailScreen').then((module) => ({ default: module.DetailScreen })))
const EditScreen = lazy(() => import('./ui/EditScreen').then((module) => ({ default: module.EditScreen })))
const MergeScreen = lazy(() => import('./ui/MergeScreen').then((module) => ({ default: module.MergeScreen })))
const ImportScreen = lazy(() => import('./ui/ImportScreen').then((module) => ({ default: module.ImportScreen })))

function Screen() {
  const { view, defaultBook } = useContacts()
  const actions = useContactActions()
  const { go } = useContacts()
  useHotkeys((event) => {
    const mod = event.metaKey || event.ctrlKey
    if (mod && event.key.toLowerCase() === 'z') {
      event.preventDefault()
      void (event.shiftKey ? actions.redo() : actions.undo())
    } else if (!mod && event.key === 'c' && view.kind === 'list') {
      event.preventDefault()
      go({ kind: 'new', book: defaultBook })
    }
  })
  switch (view.kind) {
    case 'list':
      return <ListScreen view={view} />
    case 'detail':
      return <DetailScreen key={`${view.book}/${view.uid}`} book={view.book} uid={view.uid} />
    case 'edit':
      return <EditScreen key={`${view.book}/${view.uid}`} book={view.book} uid={view.uid} />
    case 'new':
      return <EditScreen key="new" book={view.book ?? defaultBook} uid={null} />
    case 'merge':
      return <MergeScreen book={view.book} />
    case 'import':
      return <ImportScreen book={view.book} />
  }
}

function Frame() {
  const navSlot = useSlot(NAV_SLOT)
  return (
    <>
      {navSlot ? createPortal(<Sidebar />, navSlot) : null}
      <Box sx={{ height: '100%', overflowY: 'auto', minHeight: 0 }}>
        <Suspense fallback={null}>
          <Screen />
        </Suspense>
      </Box>
    </>
  )
}

export function ContactsApp({ books, url }: { books: AddressBookView[]; url: string }) {
  const [session] = useState(() => new ContactsSession({ list: contactsApi.list, undo: contactsApi.undo }))
  useLoadOnChange('meta', () => void session.loadMeta())
  return (
    <ContactsProvider session={session} books={books}>
      <Box data-view={viewOf(url).kind} sx={{ height: '100%', minHeight: 0 }}>
        <Frame />
      </Box>
    </ContactsProvider>
  )
}
