import { useLocale, useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { TextField } from '@/ui/Fields'
import { Icon } from '@/ui/Icon'
import { RowButton } from '@/ui/kit'
import { cn } from '@/ui/shadcn/utils'
import { useAsyncResult } from '@/ui/hooks/useAsyncResult'
import type { WikiSpaceView, WikiTemplate } from '@/types/api'
import { navigate, wikiApi } from '../data/api'
import { useDraft } from '../model/draft'
import { FileTextIcon } from 'lucide-react'

type Props = { space: WikiSpaceView; parent: number | null; onClose: () => void }

const BLANK = ''
const NONE: WikiTemplate[] = []

export function NewPageDialog({ space, parent, onClose }: Props) {
  const t = useT()
  const locale = useLocale()
  const [{ title, template, busy }, edit] = useDraft({ title: '', template: BLANK, busy: false })
  const templates = useAsyncResult(`${space.id}:${locale}`, () => wikiApi.templates(space.id, locale), NONE, 0)
  const submit = () => {
    edit({ busy: true })
    navigate('post', `/wiki/spaces/${space.id}/pages`, { parentId: parent, title: title.trim(), template: template === BLANK ? null : template, locale }, { onSuccess: onClose, onFinish: () => edit({ busy: false }) })
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={t('wiki.page.new')}
      width={560}
      closeLabel={t('wiki.close')}
      actions={
        <>
          <Button variant="text" onClick={onClose}>
            {t('wiki.cancel')}
          </Button>
          <Button variant="filled" disabled={busy} onClick={submit}>
            {t('wiki.create')}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 pt-1">
        <TextField label={t('wiki.page.title')} value={title} autoFocus onChange={(event) => edit({ title: event.target.value })} onKeyDown={(event) => (event.key === 'Enter' ? submit() : undefined)} />
        <div className="grid gap-1">
          <span className="text-xs font-medium text-muted-foreground">{t('wiki.template.choose')}</span>
          <div role="radiogroup" aria-label={t('wiki.template.choose')} className="scroll-thin grid max-h-72 gap-2 overflow-y-auto sm:grid-cols-2">
            <Choice id={BLANK} selected={template === BLANK} emoji="" title={t('wiki.template.blank')} body={t('wiki.template.blank.body')} onPick={(id) => edit({ template: id })} />
            {templates.map((entry) => (
              <Choice key={entry.id} id={entry.id} selected={template === entry.id} emoji={entry.emoji} title={entry.title} body={entry.description} onPick={(id) => edit({ template: id })} />
            ))}
          </div>
        </div>
      </div>
    </Dialog>
  )
}

function Choice({ id, selected, emoji, title, body, onPick }: { id: string; selected: boolean; emoji: string; title: string; body: string; onPick: (id: string) => void }) {
  return (
    <RowButton role="radio" aria-checked={selected} onClick={() => onPick(id)} className={cn('items-start gap-3 rounded-md border border-border p-2', selected && 'border-primary bg-selected')}>
      <span className="flex w-6 shrink-0 justify-center text-md">{emoji || <Icon icon={FileTextIcon} size={18} className="text-muted-foreground" />}</span>
      <span className="min-w-0">
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs text-muted-foreground">{body}</span>
      </span>
    </RowButton>
  )
}
