import { usePage } from '@inertiajs/react'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { useContributedNewEntries } from '@/ui/hooks/newEntries'
import { Menu, type MenuEntry } from '@/ui/Menu'
import { creations } from './create'
import { PlusIcon } from 'lucide-react'

export function CreateMenu({ variant = 'filled' }: { variant?: 'filled' | 'fab' }) {
  const t = useT()
  const { props, url } = usePage()
  const path = new URL(url, 'http://local').pathname
  const contributed = useContributedNewEntries()
  const ids = new Set(contributed.map((entry) => entry.id))
  const global: MenuEntry[] = creations(props.calls)
    .filter((entry) => !ids.has(entry.id))
    .map((entry) => ({ id: entry.id, label: t(entry.label), icon: entry.icon, onSelect: () => entry.run({ t, path }) }))
  const here = contributed.filter((entry) => entry.kind !== 'separator')
  const entries: MenuEntry[] = here.length > 0 ? [...here, { kind: 'separator', id: 'sep-global' }, ...global] : global
  return <Menu align="end" entries={entries} trigger={<Button variant={variant} icon={PlusIcon}>{t('shell.new')}</Button>} />
}
