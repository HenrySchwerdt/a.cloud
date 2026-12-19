import { Head } from '@inertiajs/react'
import type { ReactNode } from 'react'
import type { NetworkAdminView } from '@/types/api'
import SuiteLayout from '@/layouts/SuiteLayout'
import { NetworkView } from '@/features/admin'
import { useT } from '@/i18n'

export default function Network({ network }: { network: NetworkAdminView }) {
  const t = useT()
  return (
    <>
      <Head title={t('admin.nav.network')} />
      <NetworkView network={network} />
    </>
  )
}

Network.layout = (page: ReactNode) => <SuiteLayout>{page}</SuiteLayout>
