import { useState } from 'react'
import { router } from '@inertiajs/react'
import { httpApi } from '@/http/client'
import type { MailDnsCheckView, MailDomainSetup } from '@/types/api'
import { useT } from '@/i18n'
import { failureText } from '@/i18n/serverErrors'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { notify, notifyError } from '@/ui/hooks/snackbar'
import { RecordsList } from './RecordsList'
import { hasKey, stateMap } from './mailModel'
import { KeyRoundIcon, RefreshCwIcon } from 'lucide-react'

type Props = { initial: MailDomainSetup; onClose: () => void }

export function DomainDialog({ initial, onClose }: Props) {
  const t = useT()
  const [setup, setSetup] = useState(initial)
  const [checks, setChecks] = useState<MailDnsCheckView[] | null>(null)
  const [busy, setBusy] = useState(false)
  const { domain } = setup
  async function run(task: () => Promise<void>): Promise<void> {
    setBusy(true)
    try {
      await task()
    } catch (failure) {
      notifyError(failureText(t, failure))
    } finally {
      setBusy(false)
    }
  }
  const generate = () =>
    run(async () => {
      setSetup(await httpApi.generateDkim(domain.id))
      setChecks(null)
      router.reload({ only: ['domains'] })
      notify(t('admin.mail.keyCreated'))
    })
  const check = () =>
    run(async () => {
      setChecks(await httpApi.checkMailDns(domain.id))
    })
  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={t('admin.mail.recordsTitle', { name: domain.name })}
      description={hasKey(domain.dkimSelector) ? t('admin.mail.recordsBody') : t('admin.mail.recordsNoKey')}
      width={720}
      actions={
        <>
          <Button onClick={onClose}>{t('common.close')}</Button>
          {hasKey(domain.dkimSelector) ? null : (
            <Button variant="outlined" icon={KeyRoundIcon} disabled={busy} onClick={generate}>
              {t('admin.mail.generateKey')}
            </Button>
          )}
          <Button variant="filled" icon={RefreshCwIcon} disabled={busy} onClick={check}>
            {t('admin.mail.check')}
          </Button>
        </>
      }
    >
      <RecordsList records={setup.records} states={checks ? stateMap(checks) : undefined} />
    </Dialog>
  )
}
