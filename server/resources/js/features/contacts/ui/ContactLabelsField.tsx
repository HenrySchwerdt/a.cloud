import Box from '@mui/material/Box'
import { Menu, type MenuEntry } from '@/ui/Menu'
import { Button } from '@/ui/Button'
import { StatusChip } from '@/ui/kit'
import { IconButton } from '@/ui/Button'
import { useContactsT } from '../messages'
import { Icon } from '@/ui/Icon'
import { PlusIcon, TagIcon, XIcon } from 'lucide-react'

type Props = { value: readonly string[]; known: readonly string[]; onChange: (labels: string[]) => void; onNew: () => void }

export function ContactLabelsField({ value, known, onChange, onNew }: Props) {
  const t = useContactsT()
  const entries: MenuEntry[] = [
    ...known.map((name): MenuEntry => ({ id: `label:${name}`, label: name, checked: value.includes(name), onSelect: () => onChange(value.includes(name) ? value.filter((entry) => entry !== name) : [...value, name]) })),
    ...(known.length > 0 ? [{ kind: 'separator', id: 'sep' } satisfies MenuEntry] : []),
    { id: 'new', label: t('con.label.new'), icon: <Icon icon={PlusIcon} size={20} />, onSelect: onNew },
  ]
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
      <Box sx={{ width: 40, display: 'flex', color: 'text.secondary' }}><Icon icon={TagIcon} size={24} /></Box>
      {value.map((name) => (
        <Box key={name} sx={{ display: 'inline-flex', alignItems: 'center' }}>
          <StatusChip label={name} />
          <IconButton small icon={XIcon} label={t('con.label.removeFrom', { name })} onClick={() => onChange(value.filter((entry) => entry !== name))} />
        </Box>
      ))}
      <Menu trigger={<Button variant="text" icon={PlusIcon}>{t('con.label.add')}</Button>} entries={entries} />
    </Box>
  )
}
