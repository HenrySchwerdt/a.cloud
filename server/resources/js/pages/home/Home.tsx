import type { ReactNode } from 'react'
import { Head } from '@inertiajs/react'
import SuiteLayout from '@/layouts/SuiteLayout'
import { HomePage, type HomeView } from '@/features/home'
import { useT } from '@/i18n'

export default function Home({ home }: { home: HomeView }) {
  const t = useT()
  return (
    <>
      <Head title={t('home.title')} />
      <HomePage home={home} />
    </>
  )
}

Home.layout = (page: ReactNode) => <SuiteLayout>{page}</SuiteLayout>
