import Box from '@mui/material/Box'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { TextField } from '@/ui/Fields'
import { send } from '../data/api'
import { useDraft } from '../model/draft'

export function TemplateDialog({ pageId, defaultTitle, onClose }: { pageId: number; defaultTitle: string; onClose: () => void }) {
  const t = useT()
  const [{ title, description }, edit] = useDraft({ title: defaultTitle, description: '' })
  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={t('wiki.template.save')}
      description={t('wiki.template.save.body')}
      width={480}
      closeLabel={t('wiki.close')}
      actions={
        <>
          <Button variant="text" onClick={onClose}>
            {t('wiki.cancel')}
          </Button>
          <Button variant="filled" disabled={!title.trim()} onClick={() => send('post', `/wiki/pages/${pageId}/template`, { title: title.trim(), description }, { onSuccess: onClose })}>
            {t('wiki.save')}
          </Button>
        </>
      }
    >
      <Box sx={{ display: 'grid', gap: 2, pt: 1 }}>
        <TextField label={t('wiki.page.title')} value={title} autoFocus onChange={(event) => edit({ title: event.target.value })} />
        <TextField label={t('wiki.space.description')} value={description} onChange={(event) => edit({ description: event.target.value })} />
      </Box>
    </Dialog>
  )
}
