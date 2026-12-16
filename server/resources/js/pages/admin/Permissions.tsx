import { Head } from '@inertiajs/react'
import type { ReactNode } from 'react'
import SuiteLayout from '@/layouts/SuiteLayout'
import { PermissionsView } from '@/features/admin'
import type { Data } from '@/features/admin/permissions/model'
import { useT } from '@/i18n'

export default function Permissions(props: Data) {
  const t = useT()
  return (
    <>
      <Head title={t('admin.nav.permissions')} />
      <PermissionsView {...props} />
    </>
  )
}

Permissions.layout = (page: ReactNode) => <SuiteLayout>{page}</SuiteLayout>
