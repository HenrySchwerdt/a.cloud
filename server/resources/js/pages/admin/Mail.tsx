import { Head } from '@inertiajs/react'
import type { ReactNode } from 'react'
import type { MailDomainView } from '@/types/api'
import SuiteLayout from '@/layouts/SuiteLayout'
import { MailView } from '@/features/admin'
import { useT } from '@/i18n'

export default function Mail({ domains }: { domains: MailDomainView[] }) {
  const t = useT()
  return (
    <>
      <Head title={t('admin.nav.mail')} />
      <MailView domains={domains} />
    </>
  )
}

Mail.layout = (page: ReactNode) => <SuiteLayout>{page}</SuiteLayout>
