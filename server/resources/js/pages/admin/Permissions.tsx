import { Head } from '@inertiajs/react'
import type { ReactNode } from 'react'
import SuiteLayout from '@/layouts/SuiteLayout'
import { PermissionsView } from '@/features/admin'
import { useT } from '@/i18n'

export default function Permissions() {
  const t = useT()
  return (
    <>
      <Head title={t('admin.nav.permissions')} />
      <PermissionsView />
    </>
  )
}

Permissions.layout = (page: ReactNode) => <SuiteLayout>{page}</SuiteLayout>
