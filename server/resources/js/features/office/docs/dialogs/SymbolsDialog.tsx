import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useT, type MessageKey } from '@/i18n'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { ToolbarButton } from '@/ui/kit'
import { SYMBOL_GROUPS } from './symbols'

const NAMES: Record<string, MessageKey> = {
  punctuation: 'office.symbols.punctuation',
  currency: 'office.symbols.currency',
  math: 'office.symbols.math',
  arrows: 'office.symbols.arrows',
  greek: 'office.symbols.greek',
}

type Props = { onPick: (symbol: string) => void; onClose: () => void }

export function SymbolsDialog({ onPick, onClose }: Props) {
  const t = useT()
  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={t('office.cmd.symbols')}
      width={520}
      actions={
        <Button variant="text" onClick={onClose}>
          {t('office.common.close')}
        </Button>
      }
    >
      <Box sx={{ display: 'grid', gap: 1.5 }}>
        {SYMBOL_GROUPS.map((group) => (
          <Box key={group.id}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
              {t(NAMES[group.id] ?? 'office.symbols.punctuation')}
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '2px' }}>
              {group.symbols.map((symbol) => (
                <ToolbarButton key={symbol} label={symbol} text={symbol} width={36} onClick={() => onPick(symbol)} />
              ))}
            </Box>
          </Box>
        ))}
      </Box>
    </Dialog>
  )
}
