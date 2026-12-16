import { Pressable, ToolbarButton } from '@/ui/kit'
import Box from '@mui/material/Box'
import { useT } from '@/i18n'
import { OfficeIcon } from '../icons/OfficeIcon'

export const FILMSTRIP_WIDTH = 224

type Props = { count: number; active: number; onSelect: (index: number) => void; onCollapse: () => void }

export function Filmstrip({ count, active, onSelect, onCollapse }: Props) {
  const t = useT()
  return (
    <Box component="nav" aria-label={t('office.slides.filmstrip')} sx={{ width: FILMSTRIP_WIDTH, flex: 'none', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <Box sx={{ flex: 1, overflow: 'auto', pt: 1.25, pl: '22px' }}>
        {Array.from({ length: count }, (_, index) => (
          <Box key={index} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, mb: 1.5 }}>
            <Box component="span" sx={{ width: 16, textAlign: 'right', fontSize: 12, color: index === active ? 'text.primary' : 'text.secondary', pt: 0.5 }}>
              {index + 1}
            </Box>
            <Pressable
              aria-label={t('office.slides.number', { n: index + 1 })}
              aria-current={index === active}
              onClick={() => onSelect(index)}
              sx={{ width: 153, height: 87, borderRadius: '8px', bgcolor: 'background.paper', border: '3px solid', borderColor: index === active ? 'primary.main' : 'outlineVariant', boxSizing: 'border-box', overflow: 'hidden' }}
            />
          </Box>
        ))}
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, height: 56, pl: 1.5 }}>
        <ToolbarButton label={t('office.slides.gridView')} icon={<OfficeIcon name="grid_view" size={20} />} disabled />
        <ToolbarButton label={t('office.slides.collapse')} icon={<OfficeIcon name="chevron_left" size={22} />} onClick={onCollapse} />
      </Box>
    </Box>
  )
}
