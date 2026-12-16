import { Head } from '@inertiajs/react'
import type { ReactNode } from 'react'
import SuiteLayout from '@/layouts/SuiteLayout'
import { ProfileView } from '@/features/account'
import { useT } from '@/i18n'

export default function Profile() {
  const t = useT()
  return (
    <>
      <Head title={t('app.account')} />
      <ProfileView />
    </>
  )
}

Profile.layout = (page: ReactNode) => <SuiteLayout>{page}</SuiteLayout>
