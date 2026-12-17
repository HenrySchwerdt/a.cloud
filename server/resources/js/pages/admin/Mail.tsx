import { Head } from '@inertiajs/react'
import type { ReactNode } from 'react'
import type { MailAddressView, MailDomainView, Person } from '@/types/api'
import SuiteLayout from '@/layouts/SuiteLayout'
import { MailView } from '@/features/admin'
import { useT } from '@/i18n'

type Props = { domains: MailDomainView[]; addresses: MailAddressView[]; people: Person[]; focus: number | null }

export default function Mail({ domains, addresses, people, focus }: Props) {
  const t = useT()
  return (
    <>
      <Head title={t('admin.nav.mail')} />
      <MailView domains={domains} addresses={addresses} people={people} focus={focus} />
    </>
  )
}

Mail.layout = (page: ReactNode) => <SuiteLayout>{page}</SuiteLayout>
