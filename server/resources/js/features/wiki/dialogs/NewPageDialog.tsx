import Box from '@mui/material/Box'
import ListItemButton from '@mui/material/ListItemButton'
import Typography from '@mui/material/Typography'
import { useLocale, useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { TextField } from '@/ui/Fields'
import { Icon } from '@/ui/Icon'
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
      <Box sx={{ display: 'grid', gap: 2, pt: 1 }}>
        <TextField label={t('wiki.page.title')} value={title} autoFocus onChange={(event) => edit({ title: event.target.value })} onKeyDown={(event) => (event.key === 'Enter' ? submit() : undefined)} />
        <Typography variant="subtitle2">{t('wiki.template.choose')}</Typography>
        <Box role="radiogroup" aria-label={t('wiki.template.choose')} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1, maxHeight: 280, overflowY: 'auto' }}>
          <Choice id={BLANK} selected={template === BLANK} emoji="" title={t('wiki.template.blank')} body={t('wiki.template.blank.body')} onPick={(id) => edit({ template: id })} />
          {templates.map((entry) => (
            <Choice key={entry.id} id={entry.id} selected={template === entry.id} emoji={entry.emoji} title={entry.title} body={entry.description} onPick={(id) => edit({ template: id })} />
          ))}
        </Box>
      </Box>
    </Dialog>
  )
}

function Choice({ id, selected, emoji, title, body, onPick }: { id: string; selected: boolean; emoji: string; title: string; body: string; onPick: (id: string) => void }) {
  return (
    <ListItemButton role="radio" aria-checked={selected} selected={selected} onClick={() => onPick(id)} sx={{ borderRadius: 2, border: 1, borderColor: selected ? 'primary.main' : 'divider', gap: 1.5, alignItems: 'flex-start' }}>
      <Box sx={{ fontSize: 22, width: 28, textAlign: 'center' }}>{emoji || <Icon icon={FileTextIcon} />}</Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="subtitle2">{title}</Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
          {body}
        </Typography>
      </Box>
    </ListItemButton>
  )
}
