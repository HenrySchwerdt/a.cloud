import { Suspense, type ReactNode } from 'react'
import { Head, usePage } from '@inertiajs/react'
import SuiteLayout from '@/layouts/SuiteLayout'
import { ContactsApp } from '@/features/contacts'
import type { AddressBookView } from '@/types/api'
import { useT } from '@/i18n'

export default function Contacts({ books }: { books: AddressBookView[] }) {
  const t = useT()
  const { url } = usePage()
  return (
    <>
      <Head title={t('app.contacts')} />
      <Suspense fallback={null}>
        <ContactsApp books={books} url={url} />
      </Suspense>
    </>
  )
}

Contacts.layout = (page: ReactNode) => <SuiteLayout>{page}</SuiteLayout>
