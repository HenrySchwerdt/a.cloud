import { Head } from '@inertiajs/react'
import type { ReactNode } from 'react'
import type { EnrolledUser, ProviderView, SsoSettings } from '@/types/api'
import SuiteLayout from '@/layouts/SuiteLayout'
import { AdminSsoView } from '@/features/sso'
import { useT } from '@/i18n'

export default function Sso({
  providers,
  settings,
  enrolled,
}: {
  providers: ProviderView[]
  settings: SsoSettings
  enrolled: EnrolledUser[]
}) {
  const t = useT()
  return (
    <>
      <Head title={t('admin.nav.security')} />
      <AdminSsoView providers={providers} settings={settings} enrolled={enrolled} />
    </>
  )
}

Sso.layout = (page: ReactNode) => <SuiteLayout>{page}</SuiteLayout>
