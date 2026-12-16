import { use, useState } from 'react'
import { usePage } from '@inertiajs/react'
import type { CalendarView } from '@/types/api'
import { httpCalendarPort } from './data/httpPort'
import { loadRange } from './data/loadRange'
import { ensureTemporal } from './engine/temporal'
import { useLoadOnChange } from '@/ui/hooks/useLoadOnChange'
import { CalendarStore } from './state/store'
import { CalendarPage } from './views/CalendarPage'

const ready = ensureTemporal()

function zoneOfBrowser(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone
}

export function CalendarApp({ calendars }: { calendars: CalendarView[] }) {
  use(ready)
  const me = usePage().props.me
  const [store] = useState(() => new CalendarStore([], [], httpCalendarPort))
  useLoadOnChange(calendars.map((calendar) => calendar.id).join(','), () => store.setCalendars(calendars))
  const zone = zoneOfBrowser()
  return (
    <CalendarPage
      store={store}
      displayZone={zone}
      myEmail={me?.email ?? ''}
      people={[]}
      busy={new Map()}
      slots={{}}
      weekStart={1}
      isSample={false}
      zones={[]}
      onRange={(range) => {
        void loadRange(range.fromMs, range.toMs, calendars.map((calendar) => calendar.id)).then((events) => store.mergeEvents(events))
      }}
    />
  )
}
