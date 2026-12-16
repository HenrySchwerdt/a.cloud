import { use, useState } from 'react'
import { usePage } from '@inertiajs/react'
import type { CalendarView } from '@/types/api'
import { calendarsApi } from './data/calendars'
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
  useLoadOnChange(calendars.map((calendar) => calendar.id).join(','), () => {
    if (calendars.length > 0) store.setCalendars(calendars)
    else void calendarsApi.list().then((listed) => store.setCalendars(listed))
  })
  const zone = zoneOfBrowser()
  return (
    <CalendarPage
      store={store}
      displayZone={zone}
      myEmail={me?.email ?? me?.username ?? ''}
      myAddresses={[me?.email, me?.username].filter((address): address is string => typeof address === 'string' && address !== '')}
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
