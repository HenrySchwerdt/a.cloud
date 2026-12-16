import { Page } from '@/ui/Page'
import Box from '@mui/material/Box'
import { usePage } from '@inertiajs/react'
import { useMinuteClock } from '@/ui/hooks/useMinuteClock'
import { AdminNotes } from './AdminNotes'
import { AppsRow } from './AppsRow'
import { Continue } from './Continue'
import { Greeting } from './Greeting'
import { Onboarding } from './Onboarding'
import { Schedule } from './Schedule'
import { Waiting } from './Waiting'
import { WikiToday } from './WikiToday'
import type { HomeView } from './types'

export function HomePage({ home }: { home: HomeView }) {
  const { me, calls } = usePage().props
  const now = useMinuteClock()
  const waiting = home.waiting ?? []
  const recent = home.recent ?? []
  const events = home.events
  const wiki = home.wiki ?? []
  const empty = (events?.items.length ?? 0) === 0 && waiting.length === 0 && recent.length === 0 && wiki.length === 0
  return (
    <Page>
        <Greeting name={me?.displayName ?? ''} now={now} />
        {home.notes && home.notes.length > 0 ? <AdminNotes notes={home.notes} /> : null}
        {empty ? (
          <Onboarding />
        ) : (
          <>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: waiting.length > 0 && events ? '1.25fr 1fr' : '1fr' }, columnGap: 6, rowGap: 3, mb: 3.5 }}>
              {events ? <Schedule events={events} now={now} /> : null}
              {waiting.length > 0 ? <Waiting items={waiting} /> : null}
            </Box>
            {wiki.length > 0 ? (
              <Box sx={{ mb: 3 }}>
                <WikiToday pages={wiki} />
              </Box>
            ) : null}
            {recent.length > 0 ? (
              <Box sx={{ mb: 3 }}>
                <Continue entries={recent} />
              </Box>
            ) : null}
          </>
        )}
        <Box sx={{ mt: empty ? 6 : 0 }}>
          <AppsRow isAdmin={me?.isAdmin === true} calls={calls} />
        </Box>
    </Page>
  )
}
