import { useReducer } from 'react'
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

type State = { setup: MailDomainSetup; checks: MailDnsCheckView[] | null; busy: boolean }
type Event = { type: 'busy'; busy: boolean } | { type: 'setup'; setup: MailDomainSetup } | { type: 'checks'; checks: MailDnsCheckView[] }

function reduce(state: State, event: Event): State {
  switch (event.type) {
    case 'busy':
      return { ...state, busy: event.busy }
    case 'setup':
      return { ...state, setup: event.setup, checks: null }
    case 'checks':
      return { ...state, checks: event.checks }
  }
}

export function DomainDialog({ setup: given, onClose }: { setup: MailDomainSetup; onClose: () => void }) {
  const t = useT()
  const [{ setup, checks, busy }, dispatch] = useReducer(reduce, { setup: given, checks: null, busy: false })
  const { domain } = setup
  async function run(task: () => Promise<void>): Promise<void> {
    dispatch({ type: 'busy', busy: true })
    try {
      await task()
    } catch (failure) {
      notifyError(failureText(t, failure))
    } finally {
      dispatch({ type: 'busy', busy: false })
    }
  }
  const generate = () =>
    run(async () => {
      dispatch({ type: 'setup', setup: await httpApi.generateDkim(domain.id) })
      router.reload({ only: ['domains'] })
      notify(t('admin.mail.keyCreated'))
    })
  const check = () => run(async () => dispatch({ type: 'checks', checks: await httpApi.checkMailDns(domain.id) }))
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
