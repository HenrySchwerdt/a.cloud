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
      <div className="grid gap-3">
        {SYMBOL_GROUPS.map((group) => (
          <div key={group.id}>
            <p className="mb-1 text-sm text-muted-foreground">{t(NAMES[group.id] ?? 'office.symbols.punctuation')}</p>
            <div className="flex flex-wrap gap-0.5">
              {group.symbols.map((symbol) => (
                <ToolbarButton key={symbol} label={symbol} text={symbol} width={36} onClick={() => onPick(symbol)} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </Dialog>
  )
}
