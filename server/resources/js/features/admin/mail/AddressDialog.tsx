import { useState, type FormEvent } from 'react'
import { router } from '@inertiajs/react'
import type { MailDomainView, Person } from '@/types/api'
import { useMailT } from '@/features/mail/light'
import { useT } from '@/i18n'
import { failureText } from '@/i18n/serverErrors'
import { Button } from '@/ui/Button'
import { Dialog, DialogActions } from '@/ui/Dialog'
import { SelectField, TextField } from '@/ui/Fields'
import { notify } from '@/ui/hooks/snackbar'
import { addressApi } from './addressApi'

type Props = { domains: readonly MailDomainView[]; people: readonly Person[]; fixed: Person | null; onClose: () => void }

export function AddressDialog({ domains, people, fixed, onClose }: Props) {
  const t = useT()
  const m = useMailT()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setBusy(true)
    try {
      await addressApi.create({
        domainId: Number(data.get('domain')),
        localPart: String(data.get('localPart') ?? '').trim(),
        userId: fixed?.id ?? Number(data.get('person')),
        kind: String(data.get('kind')),
      })
      router.reload({ only: ['addresses'] })
      notify(m('mail.admin.added'))
      onClose()
    } catch (failure) {
      setError(failureText(t, failure))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())} title={m('mail.admin.add')} description={m('mail.admin.addBody')} width={480}>
      <form onSubmit={submit} className="grid gap-3">
        <TextField name="localPart" label={m('mail.admin.localPart')} error={error} autoFocus required autoComplete="off" />
        <SelectField name="domain" label={m('mail.admin.domain')}>
          {domains.map((domain) => (
            <option key={domain.id} value={domain.id}>
              {domain.name}
            </option>
          ))}
        </SelectField>
        {fixed ? null : (
          <SelectField name="person" label={m('mail.admin.person')}>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.displayName} ({person.username})
              </option>
            ))}
          </SelectField>
        )}
        <SelectField name="kind" label={m('mail.admin.kind')}>
          <option value="alias">{m('mail.admin.alias')}</option>
          <option value="primary">{m('mail.admin.primary')}</option>
        </SelectField>
        <DialogActions>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" variant="filled" disabled={busy}>
            {m('mail.admin.add')}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
