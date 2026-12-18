import { Form } from '@inertiajs/react'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Dialog, DialogActions } from '@/ui/Dialog'
import { TextField } from '@/ui/Fields'
import { serverError } from '@/i18n/serverErrors'

type Props = { parentId: number; onClose: () => void }

export function NewFolderDialog({ parentId, onClose }: Props) {
  const t = useT()
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())} title={t('files.newFolder.title')}>
      <Form
        action="/files/folders"
        method="post"
        style={{ display: 'contents' }}
        options={{ preserveScroll: true, preserveState: true, only: ['folder', 'crumbs', 'entries', 'me'], reset: ['entries'] }}
        transform={(data) => ({ parentId, name: String(data.name).trim() })}
        onSuccess={onClose}
      >
        {({ errors, processing }) => (
          <>
            <TextField
              name="name"
              label={t('files.newFolder.label')}
              defaultValue={t('files.newFolder.default')}
              autoFocus
              required
              onFocus={(event) => event.currentTarget.select()}
              error={serverError(t, errors.name)}
            />
            <DialogActions>
              <Button onClick={onClose}>{t('common.cancel')}</Button>
              <Button type="submit" disabled={processing}>
                {t('files.newFolder.create')}
              </Button>
            </DialogActions>
          </>
        )}
      </Form>
    </Dialog>
  )
}
