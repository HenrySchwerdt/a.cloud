import { Head } from '@inertiajs/react'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'
import type { AddressBookView } from '@/types/api'
import SuiteLayout from '@/layouts/SuiteLayout'

export default function Contacts({ books }: { books: AddressBookView[] }) {
  return (
    <>
      <Head title="Contacts" />
      {books.map((book) => (
        <Typography key={book.id}>{book.name}</Typography>
      ))}
    </>
  )
}

Contacts.layout = (page: ReactNode) => <SuiteLayout>{page}</SuiteLayout>
