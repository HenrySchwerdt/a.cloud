import { useT } from '@/i18n'
import { Button } from '@/ui/Button'

type Props = { onShare: () => void; compact?: boolean; disabled?: boolean }

export function ShareSplit({ onShare, compact, disabled }: Props) {
  const t = useT()
  return (
    <Button variant="tonal" icon="lock" disabled={disabled} onClick={onShare} aria-label={compact ? t('office.header.share') : undefined}>
      {compact ? null : t('office.header.share')}
    </Button>
  )
}
