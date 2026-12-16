import { Suspense, type ReactNode } from 'react'
import { Head } from '@inertiajs/react'
import SuiteLayout from '@/layouts/SuiteLayout'
import { CalendarApp } from '@/features/calendar'
import type { CalendarView } from '@/types/api'
import { useT } from '@/i18n'

export default function Calendar({ calendars }: { calendars: CalendarView[] }) {
  const t = useT()
  return (
    <>
      <Head title={t('app.calendar')} />
      <Suspense fallback={null}>
        <CalendarApp calendars={calendars} />
      </Suspense>
    </>
  )
}

Calendar.layout = (page: ReactNode) => <SuiteLayout>{page}</SuiteLayout>
