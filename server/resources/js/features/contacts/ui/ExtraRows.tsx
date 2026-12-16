import Box from '@mui/material/Box'
import { Button, IconButton } from '@/ui/Button'
import { TextField } from '@/ui/Fields'
import { DateField } from '@/ui/kit'
import type { LabeledValue } from '@/types/api'
import { useContactsT } from '../messages'
import { DATE_LABELS } from '../model/display'
import type { EditorAction } from '../model/editorState'
import { ContactsIcon } from './ContactsIcon'
import { LabelSelect } from './LabelSelect'

type Props = { rows: readonly LabeledValue[]; dispatch: (action: EditorAction) => void }

function Lead({ show, icon }: { show: boolean; icon: 'event' | 'badge' }) {
  return <Box sx={{ width: 40, display: 'flex', color: 'text.secondary', flex: 'none' }}>{show ? <ContactsIcon name={icon} size={24} /> : null}</Box>
}

export function DateRows({ rows, dispatch }: Props) {
  const t = useContactsT()
  const locale = t.locale === 'de' ? 'de' : 'en'
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {rows.map((row, index) => (
        <Box key={index} sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
          <Lead show={index === 0} icon="event" />
          <Box sx={{ flex: 1, minWidth: 0, maxWidth: 260 }}>
            <DateField locale={locale} label={t('con.field.date')} value={row.value || null} onChange={(iso) => dispatch({ type: 'row', list: 'dates', index, value: iso ?? '', label: row.label })} openLabel={t('con.date.open')} />
          </Box>
          <LabelSelect label={t('con.type.label')} value={row.label} presets={DATE_LABELS} onChange={(label) => dispatch({ type: 'row', list: 'dates', index, value: row.value, label })} />
          <IconButton icon="close" label={t('con.row.remove')} onClick={() => dispatch({ type: 'removeRow', list: 'dates', index })} />
        </Box>
      ))}
      <Box sx={{ pl: 5.5 }}>
        <Button variant="text" icon="add" onClick={() => dispatch({ type: 'addRow', list: 'dates', label: 'anniversary' })}>{t('con.date.add')}</Button>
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
          <Lead show={index === 0} icon="badge" />
          <Box sx={{ flex: 1, minWidth: 0, display: 'grid', gap: 1, gridTemplateColumns: { xs: '1fr', sm: '1fr 2fr' } }}>
            <TextField label={t('con.field.customName')} value={row.label} onChange={(event) => dispatch({ type: 'row', list: 'custom', index, value: row.value, label: event.target.value })} />
            <TextField label={t('con.field.customValue')} value={row.value} onChange={(event) => dispatch({ type: 'row', list: 'custom', index, value: event.target.value, label: row.label })} />
          </Box>
          <IconButton icon="close" label={t('con.row.remove')} onClick={() => dispatch({ type: 'removeRow', list: 'custom', index })} />
        </Box>
      ))}
      <Box sx={{ pl: 5.5 }}>
        <Button variant="text" icon="add" onClick={() => dispatch({ type: 'addRow', list: 'custom', label: '' })}>{t('con.custom.add')}</Button>
      </Box>
    </Box>
  )
}
