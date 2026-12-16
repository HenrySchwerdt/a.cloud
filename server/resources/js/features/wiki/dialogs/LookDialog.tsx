import { useT, type MessageKey } from '@/i18n'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { cn } from '@/ui/shadcn/utils'
import { send } from '../data/api'
import { COVERS, coverClass } from '../model/covers'
import { useDraft } from '../model/draft'
import { EmojiField } from './EmojiField'

const COVER_LABEL: Record<string, MessageKey> = { '': 'wiki.cover.none', blue: 'wiki.cover.blue', green: 'wiki.cover.green', yellow: 'wiki.cover.yellow', red: 'wiki.cover.red', purple: 'wiki.cover.purple', grey: 'wiki.cover.grey' }

type Props = { pageId: number; emoji: string; cover: string; onClose: () => void }

export function LookDialog({ pageId, emoji: initialEmoji, cover: initialCover, onClose }: Props) {
  const t = useT()
  const [{ emoji, cover }, edit] = useDraft({ emoji: initialEmoji, cover: initialCover })
  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={t('wiki.look.title')}
      width={480}
      closeLabel={t('wiki.close')}
      actions={
        <>
          <Button variant="text" onClick={onClose}>
            {t('wiki.cancel')}
          </Button>
          <Button variant="filled" onClick={() => send('put', `/wiki/pages/${pageId}/look`, { emoji, cover }, { onSuccess: onClose })}>
            {t('wiki.save')}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 pt-1">
        <EmojiField value={emoji} onChange={(value) => edit({ emoji: value })} allowNone />
        <div role="radiogroup" aria-label={t('wiki.look.cover')} className="flex flex-wrap gap-2">
          {['', ...COVERS].map((name) => (
            <Button key={name || 'none'} variant={cover === name ? 'tonal' : 'neutral'} compact aria-label={t(COVER_LABEL[name] ?? 'wiki.cover.none')} role="radio" aria-checked={cover === name} onClick={() => edit({ cover: name })}>
              <span className={cn('h-4 w-7 rounded-sm border border-border', coverClass(name))} />
            </Button>
          ))}
        </div>
      </div>
    </Dialog>
  )
}
