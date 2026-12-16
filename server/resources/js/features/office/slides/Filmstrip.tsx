import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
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
            <ButtonBase
              aria-label={t('office.slides.number', { n: index + 1 })}
              aria-current={index === active}
              onClick={() => onSelect(index)}
              sx={{ width: 153, height: 87, borderRadius: '8px', bgcolor: 'background.paper', border: '3px solid', borderColor: index === active ? 'primary.main' : 'outlineVariant', boxSizing: 'border-box', overflow: 'hidden' }}
            />
          </Box>
        ))}
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, height: 56, pl: 1.5 }}>
        <Tooltip title={t('office.slides.gridView')}>
          <IconButton aria-label={t('office.slides.gridView')} sx={{ width: 36, height: 36, color: 'text.primary' }}>
            <OfficeIcon name="grid_view" size={20} />
          </IconButton>
        </Tooltip>
        <Tooltip title={t('office.slides.collapse')}>
          <IconButton aria-label={t('office.slides.collapse')} onClick={onCollapse} sx={{ width: 36, height: 36, color: 'text.primary' }}>
            <OfficeIcon name="chevron_left" size={22} />
          </IconButton>
        </Tooltip>
      </Box>
    </Box>
  )
}
