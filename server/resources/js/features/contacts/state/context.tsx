import { createContext, use, useSyncExternalStore, type ReactNode } from 'react'
import { router, usePage } from '@inertiajs/react'
import type { AddressBookView } from '@/types/api'
import { useContactsT, type ContactsTranslator } from '../messages'
import { hrefOf, viewOf, type ContactsView } from '../model/route'
import type { ContactsSession, SessionState } from './session'

export type Go = (view: ContactsView, replace?: boolean) => void

type Value = { session: ContactsSession; books: readonly AddressBookView[] }

const ContactsContext = createContext<Value | null>(null)

export function ContactsProvider({ session, books, children }: Value & { children: ReactNode }) {
  return <ContactsContext value={{ session, books }}>{children}</ContactsContext>
}

export function useContacts(): Value & { t: ContactsTranslator; go: Go; view: ContactsView; defaultBook: string; canWrite: (book: string) => boolean } {
  const value = use(ContactsContext)
  const t = useContactsT()
  const { url } = usePage()
  if (!value) throw new Error('ContactsProvider missing')
  const go: Go = (view, replace = false) => {
    const target = { url: hrefOf(view), preserveState: true, preserveScroll: false }
    if (replace) router.replace(target)
    else router.push(target)
  }
  const writable = value.books.filter((book) => book.rights.mayWrite)
  const defaultBook = (writable.find((book) => book.isDefault) ?? writable[0] ?? value.books[0])?.id ?? ''
  const canWrite = (book: string) => value.books.find((entry) => entry.id === book)?.rights.mayWrite ?? false
  return { ...value, t, go, view: viewOf(url), defaultBook, canWrite }
}

export function useSessionState(): SessionState {
  const { session } = useContacts()
  return useSyncExternalStore(session.subscribe, session.getSnapshot)
}
