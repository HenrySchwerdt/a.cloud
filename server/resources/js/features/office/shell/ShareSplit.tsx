import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import { useT } from '@/i18n'
import { Menu } from '@/ui/Menu'
import { OfficeIcon } from '../icons/OfficeIcon'

type Props = { onShare: () => void; onCopyLink: () => void; compact?: boolean; disabled?: boolean }

const base = {
  minHeight: 40,
  bgcolor: 'secondaryContainer.main',
  color: 'secondaryContainer.contrastText',
  fontWeight: 500,
  fontSize: 14,
  letterSpacing: 0,
  '&:hover': { bgcolor: 'secondaryContainer.main', filter: 'brightness(0.95)' },
} as const

export function ShareSplit({ onShare, onCopyLink, compact, disabled }: Props) {
  const t = useT()
  if (compact) {
    return (
      <Button aria-label={t('office.header.share')} onClick={onShare} sx={{ ...base, borderRadius: '20px', minWidth: 40, px: 0 }}>
        <OfficeIcon name="lock" size={20} />
      </Button>
    )
  }
  return (
    <Box sx={{ display: 'flex', gap: '2px', flex: 'none' }}>
      <Button disabled={disabled} onClick={onShare} startIcon={<OfficeIcon name="lock" size={18} />} sx={{ ...base, borderRadius: '20px 4px 4px 20px', pl: 2, pr: 2.25 }}>
        {t('office.header.share')}
      </Button>
      <Menu
        align="end"
        trigger={
          <Button aria-label={t('office.header.shareMore')} aria-haspopup="menu" sx={{ ...base, borderRadius: '4px 20px 20px 4px', minWidth: 0, px: 1 }}>
            <OfficeIcon name="arrow_drop_down" size={22} />
          </Button>
        }
        entries={[{ id: 'link', label: t('office.header.copyLink'), icon: 'link', onSelect: onCopyLink }]}
      />
    </Box>
  )
}
