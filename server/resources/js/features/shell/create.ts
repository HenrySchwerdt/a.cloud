import { router } from '@inertiajs/react'
import type { LucideIcon } from '@/ui/Icon'
import type { MessageKey, Translator } from '@/i18n'
import { openCreate } from '@/features/projects/light'
import { CalendarPlusIcon, FileTextIcon, SheetIcon, SquareCheckBigIcon, UserPlusIcon, VideoIcon } from 'lucide-react'

type Context = { t: Translator; path: string }

export type Creation = { id: string; label: MessageKey; icon: LucideIcon; run: (context: Context) => void }

const ALL: readonly (Creation & { calls?: boolean })[] = [
  { id: 'document', label: 'shell.new.document', icon: FileTextIcon, run: ({ t }) => router.post('/office', { kind: 'document', name: t('office.untitled.docs') }) },
  { id: 'spreadsheet', label: 'shell.new.spreadsheet', icon: SheetIcon, run: ({ t }) => router.post('/office', { kind: 'spreadsheet', name: t('office.untitled.sheets') }) },
  { id: 'meeting', label: 'shell.new.meeting', icon: VideoIcon, calls: true, run: () => router.post('/meet', { title: '', lobby: true }) },
  { id: 'event', label: 'shell.new.event', icon: CalendarPlusIcon, run: () => router.visit('/calendar?new=1') },
  { id: 'contact', label: 'shell.new.contact', icon: UserPlusIcon, run: () => router.visit('/contacts?mode=new') },
  {
    id: 'issue',
    label: 'shell.new.issue',
    icon: SquareCheckBigIcon,
    run: ({ path }) => {
      if (!path.startsWith('/projects')) router.visit('/projects')
      openCreate()
    },
  },
]

export function creations(calls: boolean): Creation[] {
  return ALL.filter((entry) => calls || entry.calls !== true)
}
