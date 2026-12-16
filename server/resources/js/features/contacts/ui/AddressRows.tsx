import Box from '@mui/material/Box'
import { Button, IconButton } from '@/ui/Button'
import { TextField } from '@/ui/Fields'
import type { Address } from '@/types/api'
import { useContactsT } from '../messages'
import { PRESET_LABELS } from '../model/display'
import type { EditorAction } from '../model/editorState'
import { LabelSelect } from './LabelSelect'
import { Icon } from '@/ui/Icon'
import { MapPinIcon, PlusIcon, XIcon } from 'lucide-react'

export function AddressRows({ rows, dispatch }: { rows: readonly Address[]; dispatch: (action: EditorAction) => void }) {
  const t = useContactsT()
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {rows.map((row, index) => {
        const set = (patch: Partial<Address>) => dispatch({ type: 'address', index, patch })
        return (
          <Box key={index} sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
            <Box sx={{ width: 40, display: 'flex', color: 'text.secondary', flex: 'none', pt: 1.5 }}>{index === 0 ? <Icon icon={MapPinIcon} size={24} /> : null}</Box>
            <Box sx={{ flex: 1, minWidth: 0, display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
              <Box sx={{ gridColumn: '1 / -1' }}><TextField label={t('con.field.street')} autoComplete="street-address" value={row.street} onChange={(event) => set({ street: event.target.value })} /></Box>
              <TextField label={t('con.field.postalCode')} autoComplete="postal-code" value={row.postalCode} onChange={(event) => set({ postalCode: event.target.value })} />
              <TextField label={t('con.field.city')} autoComplete="address-level2" value={row.locality} onChange={(event) => set({ locality: event.target.value })} />
              <TextField label={t('con.field.region')} autoComplete="address-level1" value={row.region} onChange={(event) => set({ region: event.target.value })} />
              <TextField label={t('con.field.country')} autoComplete="country-name" value={row.country} onChange={(event) => set({ country: event.target.value })} />
              <Box sx={{ display: { sm: 'none' } }}>
                <LabelSelect label={t('con.type.label')} value={row.label} presets={PRESET_LABELS} onChange={(label) => set({ label })} />
              </Box>
            </Box>
            <Box sx={{ flex: 'none', display: { xs: 'none', sm: 'block' } }}>
              <LabelSelect label={t('con.type.label')} value={row.label} presets={PRESET_LABELS} onChange={(label) => set({ label })} />
            </Box>
            <IconButton icon={XIcon} label={t('con.row.remove')} onClick={() => dispatch({ type: 'removeAddress', index })} />
          </Box>
        )
      })}
      <Box sx={{ pl: 5.5 }}>
        <Button variant="text" icon={PlusIcon} onClick={() => dispatch({ type: 'addAddress', label: 'home' })}>{t('con.address.add')}</Button>
      </Box>
    </Box>
  )
}
