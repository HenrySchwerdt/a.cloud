import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import { useT } from '@/i18n'
import { Menu } from '@/ui/Menu'
import { OfficeIcon } from '../icons/OfficeIcon'

const side = { minHeight: 40, color: 'text.primary', borderColor: 'outline', fontWeight: 500, fontSize: 14, letterSpacing: 0 } as const

export function PresentSplit({ onPresent }: { onPresent: () => void }) {
  const t = useT()
  return (
    <Box sx={{ display: 'flex', flex: 'none', mr: 0.5 }}>
      <Button variant="outlined" onClick={onPresent} sx={{ ...side, borderRadius: '20px 0 0 20px', px: 2.5, borderRightWidth: 1 }}>
        {t('office.header.present')}
      </Button>
      <Menu
        align="end"
        trigger={
          <Button variant="outlined" aria-label={t('office.header.presentMore')} aria-haspopup="menu" sx={{ ...side, borderRadius: '0 20px 20px 0', minWidth: 0, px: 1, ml: '-1px' }}>
            <OfficeIcon name="arrow_drop_down" size={22} />
          </Button>
        }
        entries={[
          { id: 'start', label: t('office.header.presentFrom'), onSelect: onPresent },
        ]}
      />
    </Box>
  )
}
