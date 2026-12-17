import { Head } from '@inertiajs/react'
import type { ReactNode } from 'react'
import type { MailAddressView, ProfileView as Profile } from '@/types/api'
import SuiteLayout from '@/layouts/SuiteLayout'
import { ProfileView } from '@/features/account'
import { useT } from '@/i18n'

export default function Profile({ profile, addresses }: { profile: Profile; addresses: MailAddressView[] }) {
  const t = useT()
  return (
    <>
      <Head title={t('app.account')} />
      <ProfileView profile={profile} addresses={addresses} />
    </>
  )
}

Profile.layout = (page: ReactNode) => <SuiteLayout>{page}</SuiteLayout>
