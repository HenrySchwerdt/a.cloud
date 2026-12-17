import type { ReactNode } from 'react'
import { Head } from '@inertiajs/react'
import HomeLayout from '@/layouts/HomeLayout'
import { HomePage, type HomeChat, type HomeMail, type HomeView } from '@/features/home'
import { useT } from '@/i18n'

export default function Home({ home, mail, chat }: { home: HomeView; mail?: HomeMail | null; chat?: HomeChat | null }) {
  const t = useT()
  return (
    <>
      <Head title={t('home.title')} />
      <HomePage home={home} mail={mail} chat={chat} />
    </>
  )
}

Home.layout = (page: ReactNode) => <HomeLayout>{page}</HomeLayout>
