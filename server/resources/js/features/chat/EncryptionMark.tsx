import { LockIcon, LockOpenIcon } from 'lucide-react'
import { Icon } from '@/ui/Icon'
import { Tip } from '@/ui/Button'
import type { ChatTranslator } from './messages'

export function EncryptionMark({ encrypted, t, label = false }: { encrypted: boolean; t: ChatTranslator; label?: boolean }) {
  if (encrypted) return <Icon icon={LockIcon} size={14} className="shrink-0 text-subtle" />
  return (
    <Tip label={t('chat.plain.help')}>
      <span data-plain className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground" role="img" aria-label={t('chat.plain')}>
        <Icon icon={LockOpenIcon} size={14} />
        {label ? <span>{t('chat.plain')}</span> : null}
      </span>
    </Tip>
  )
}
