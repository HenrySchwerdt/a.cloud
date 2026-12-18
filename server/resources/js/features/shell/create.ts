import { router } from '@inertiajs/react'
import type { LucideIcon } from '@/ui/Icon'
import type { MessageKey, Translator } from '@/i18n'
import { createOffice, officeTemplates } from '@/features/office/light'
import { openCreate } from '@/features/projects/light'
import { CalendarPlusIcon, SquareCheckBigIcon, UserPlusIcon, VideoIcon } from 'lucide-react'

type Context = { t: Translator; path: string }

export type Creation = { id: string; label: MessageKey; icon: LucideIcon; run: (context: Context) => void }

const ALL: readonly (Creation & { calls?: boolean })[] = [
  ...officeTemplates.map((template) => ({ id: template.id, label: template.label, icon: template.icon, run: ({ t }: Context) => createOffice(template, t) })),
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
