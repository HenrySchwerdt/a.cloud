import Box from '@mui/material/Box'
import { Button, IconButton } from '@/ui/Button'
import { TextField } from '@/ui/Fields'
import { DateField } from '@/ui/kit'
import type { LabeledValue } from '@/types/api'
import { useContactsT } from '../messages'
import { DATE_LABELS } from '../model/display'
import type { EditorAction } from '../model/editorState'
import { LabelSelect } from './LabelSelect'
import { Icon, type LucideIcon } from '@/ui/Icon'
import { CalendarIcon, IdCardIcon, PlusIcon, XIcon } from 'lucide-react'

type Props = { rows: readonly LabeledValue[]; dispatch: (action: EditorAction) => void }

function Lead({ show, icon }: { show: boolean; icon: LucideIcon }) {
  return <Box sx={{ width: 40, display: 'flex', color: 'text.secondary', flex: 'none' }}>{show ? <Icon icon={icon} size={24} /> : null}</Box>
}

export function DateRows({ rows, dispatch }: Props) {
  const t = useContactsT()
  const locale = t.locale === 'de' ? 'de' : 'en'
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {rows.map((row, index) => (
        <Box key={index} sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
          <Lead show={index === 0} icon={CalendarIcon} />
          <Box sx={{ flex: 1, minWidth: 0, maxWidth: 260 }}>
            <DateField locale={locale} label={t('con.field.date')} value={row.value || null} onChange={(iso) => dispatch({ type: 'row', list: 'dates', index, value: iso ?? '', label: row.label })} openLabel={t('con.date.open')} />
          </Box>
          <LabelSelect label={t('con.type.label')} value={row.label} presets={DATE_LABELS} onChange={(label) => dispatch({ type: 'row', list: 'dates', index, value: row.value, label })} />
          <IconButton icon={XIcon} label={t('con.row.remove')} onClick={() => dispatch({ type: 'removeRow', list: 'dates', index })} />
        </Box>
      ))}
      <Box sx={{ pl: 5.5 }}>
        <Button variant="text" icon={PlusIcon} onClick={() => dispatch({ type: 'addRow', list: 'dates', label: 'anniversary' })}>{t('con.date.add')}</Button>
      </Box>
    </Box>
  )
}

export function CustomRows({ rows, dispatch }: Props) {
  const t = useContactsT()
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {rows.map((row, index) => (
        <Box key={index} sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
          <Lead show={index === 0} icon={IdCardIcon} />
          <Box sx={{ flex: 1, minWidth: 0, display: 'grid', gap: 1, gridTemplateColumns: { xs: '1fr', sm: '1fr 2fr' } }}>
            <TextField label={t('con.field.customName')} value={row.label} onChange={(event) => dispatch({ type: 'row', list: 'custom', index, value: row.value, label: event.target.value })} />
            <TextField label={t('con.field.customValue')} value={row.value} onChange={(event) => dispatch({ type: 'row', list: 'custom', index, value: event.target.value, label: row.label })} />
          </Box>
          <IconButton icon={XIcon} label={t('con.row.remove')} onClick={() => dispatch({ type: 'removeRow', list: 'custom', index })} />
        </Box>
      ))}
      <Box sx={{ pl: 5.5 }}>
        <Button variant="text" icon={PlusIcon} onClick={() => dispatch({ type: 'addRow', list: 'custom', label: '' })}>{t('con.custom.add')}</Button>
      </Box>
    </Box>
  )
}
