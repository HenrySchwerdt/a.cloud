import { useState, type FormEvent } from 'react'
import { router } from '@inertiajs/react'
import { httpApi } from '@/http/client'
import { useT } from '@/i18n'
import { failureText } from '@/i18n/serverErrors'
import { Button } from '@/ui/Button'
import { Dialog, DialogActions } from '@/ui/Dialog'
import { TextField } from '@/ui/Fields'
import { notify } from '@/ui/hooks/snackbar'

export function AddDomainDialog({ onClose }: { onClose: () => void }) {
  const t = useT()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setBusy(true)
    try {
      await httpApi.addMailDomain(String(new FormData(event.currentTarget).get('name') ?? '').trim())
      router.reload({ only: ['domains'] })
      notify(t('admin.mail.added'))
      onClose()
    } catch (failure) {
      setError(failureText(t, failure))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())} title={t('admin.mail.add')} description={t('admin.mail.addBody')} width={480}>
      <form onSubmit={submit} className="grid gap-3">
        <TextField name="name" label={t('admin.mail.domainName')} helper={t('admin.mail.domainHint')} error={error} autoFocus required autoComplete="off" />
        <DialogActions>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" variant="filled" disabled={busy}>
            {t('admin.mail.add')}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
