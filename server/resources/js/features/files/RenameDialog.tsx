import { useRef } from 'react'
import { Form } from '@inertiajs/react'
import type { FileEntry } from '@/types/api'
import { tNow, useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Dialog, DialogActions } from '@/ui/Dialog'
import { TextField } from '@/ui/Fields'
import { notify } from '@/ui/hooks/snackbar'
import { renameEntry } from './fileVisits'
import { patchPaged } from './pagedEntries'
import { idSet, patchEntries } from './propsPatch'
import { extensionStart } from './names'
import { serverError } from '@/i18n/serverErrors'

type Props = { entry: FileEntry; parentId: number; onClose: () => void }

export function RenameDialog({ entry, parentId, onClose }: Props) {
  const t = useT()
  const submitted = useRef(entry.name)
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())} title={t('files.rename.title')}>
      <Form
        action={`/files/${entry.id}/relocate`}
        method="post"
        style={{ display: 'contents' }}
        options={{ preserveScroll: true, preserveState: true, only: ['view', 'entries'] }}
        transform={(data) => {
          submitted.current = String(data.name).trim()
          return { parentId, name: submitted.current }
        }}
        optimistic={(props, data) =>
          patchEntries(props, idSet([entry]), (current) => ({ ...current, name: String(data.name).trim() }))
        }
        onSuccess={() => {
          patchPaged(idSet([entry]), (current) => ({ ...current, name: submitted.current }))
          onClose()
          notify(tNow('toast.renamed'), {
            action: { label: tNow('common.undo'), run: () => renameEntry(entry, parentId, entry.name, false) },
          })
        }}
      >
        {({ errors, processing }) => (
          <>
            <TextField
              name="name"
              label={t('files.rename.label')}
              defaultValue={entry.name}
              autoFocus
              required
              onFocus={(event) => event.currentTarget.setSelectionRange(0, extensionStart(entry.name))}
              error={serverError(t, errors.name)}
            />
            <DialogActions>
              <Button onClick={onClose}>{t('common.cancel')}</Button>
              <Button type="submit" disabled={processing}>
                {t('common.ok')}
              </Button>
            </DialogActions>
          </>
        )}
      </Form>
    </Dialog>
  )
}
