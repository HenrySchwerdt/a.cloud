import Box from '@mui/material/Box'
import { Button, IconButton } from '@/ui/Button'
import { TextField } from '@/ui/Fields'
import type { LabeledValue } from '@/types/api'
import { useContactsT, type ContactsKey } from '../messages'
import type { ValueList } from '../model/draft'
import { PHONE_LABELS, PRESET_LABELS } from '../model/display'
import type { EditorAction } from '../model/editorState'
import { LabelSelect } from './LabelSelect'
import { Icon, type LucideIcon } from '@/ui/Icon'
import { PlusIcon, XIcon } from 'lucide-react'

type Props = {
  list: ValueList
  icon: LucideIcon
  rows: readonly LabeledValue[]
  dispatch: (action: EditorAction) => void
  fieldKey: ContactsKey
  addKey: ContactsKey
  type: 'email' | 'tel' | 'url'
  autoComplete: string
}

export function ValueRows({ list, icon, rows, dispatch, fieldKey, addKey, type, autoComplete }: Props) {
  const t = useContactsT()
  const presets = list === 'phones' ? PHONE_LABELS : PRESET_LABELS
  const defaultLabel = list === 'phones' ? 'mobile' : 'home'
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {rows.map((row, index) => (
        <Box key={index} sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
          <Box sx={{ width: 40, display: 'flex', color: 'text.secondary', flex: 'none' }}>{index === 0 ? <Icon icon={icon} size={24} /> : null}</Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <TextField label={t(fieldKey)} type={type} autoComplete={autoComplete} value={row.value} onChange={(event) => dispatch({ type: 'row', list, index, value: event.target.value, label: row.label })} />
          </Box>
          <Box sx={{ flex: 'none', display: { xs: 'none', sm: 'block' } }}>
            <LabelSelect label={t('con.type.label')} value={row.label} presets={presets} onChange={(label) => dispatch({ type: 'row', list, index, value: row.value, label })} />
          </Box>
          <IconButton icon={XIcon} label={t('con.row.remove')} onClick={() => dispatch({ type: 'removeRow', list, index })} />
        </Box>
      ))}
      <Box sx={{ pl: 5.5 }}>
        <Button variant="text" icon={PlusIcon} onClick={() => dispatch({ type: 'addRow', list, label: defaultLabel })}>{t(addKey)}</Button>
      </Box>
    </Box>
  )
}
