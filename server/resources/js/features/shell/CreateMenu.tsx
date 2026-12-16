import { usePage } from '@inertiajs/react'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Menu, type MenuEntry } from '@/ui/Menu'
import { creations } from './create'
import { PlusIcon } from 'lucide-react'

export function CreateMenu() {
  const t = useT()
  const { props, url } = usePage()
  const path = new URL(url, 'http://local').pathname
  const entries: MenuEntry[] = creations(props.calls).map((entry) => ({ id: entry.id, label: t(entry.label), icon: entry.icon, onSelect: () => entry.run({ t, path }) }))
  return <Menu align="end" entries={entries} trigger={<Button variant="filled" icon={PlusIcon}>{t('shell.new')}</Button>} />
}
