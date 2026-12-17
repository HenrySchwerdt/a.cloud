import { useState } from 'react'
import { router } from '@inertiajs/react'
import { httpApi } from '@/http/client'
import type { MailAddressView, MailDomainSetup, MailDomainView, Person } from '@/types/api'
import { useT } from '@/i18n'
import { failureText } from '@/i18n/serverErrors'
import { Button } from '@/ui/Button'
import { ConfirmDialog } from '@/ui/ConfirmDialog'
import { EmptyNote } from '@/ui/EmptyNote'
import { Page } from '@/ui/Page'
import { Toolbar } from '@/ui/Toolbar'
import { useListKeys } from '@/ui/hooks/useListKeys'
import { TableCard } from '@/ui/TableCard'
import { notify, notifyError } from '@/ui/hooks/snackbar'
import { AddressesCard } from './AddressesCard'
import { AddDomainDialog } from './AddDomainDialog'
import { DomainDialog } from './DomainDialog'
import { DomainsTable, type DomainAction } from './DomainsTable'
import { MailGuide } from './MailGuide'
import { PlusIcon } from 'lucide-react'

type Dialog = { kind: 'add' } | { kind: 'records'; setup: MailDomainSetup } | { kind: 'remove' | 'removeKey'; domain: MailDomainView } | null

type Props = { domains: MailDomainView[]; addresses: MailAddressView[]; people: Person[]; focus: number | null }

export function MailView({ domains, addresses, people, focus }: Props) {
  const t = useT()
  const [dialog, setDialog] = useState<Dialog>(null)
  useListKeys()
  async function run(task: () => Promise<void>, done?: string): Promise<void> {
    try {
      await task()
      router.reload({ only: ['domains'] })
      if (done) notify(done)
    } catch (failure) {
      notifyError(failureText(t, failure))
    }
  }
  const act = (domain: MailDomainView, action: DomainAction) => {
    if (action === 'records') return run(async () => setDialog({ kind: 'records', setup: await httpApi.mailRecords(domain.id) }))
    if (action === 'generate') return run(async () => setDialog({ kind: 'records', setup: await httpApi.generateDkim(domain.id) }), t('admin.mail.keyCreated'))
    setDialog({ kind: action, domain })
    return Promise.resolve()
  }
  const confirm = (domain: MailDomainView, kind: 'remove' | 'removeKey') =>
    run(
      async () => {
        await (kind === 'remove' ? httpApi.removeMailDomain(domain.id) : httpApi.removeDkim(domain.id))
        setDialog(null)
      },
      kind === 'remove' ? t('admin.mail.removed') : t('admin.mail.keyRemoved'),
    )
  const add = (
    <Button variant="filled" icon={PlusIcon} onClick={() => setDialog({ kind: 'add' })}>
      {t('admin.mail.add')}
    </Button>
  )
  return (
    <Page title={t('admin.mail.title')} lead={t('admin.mail.lead')}>
      <Toolbar label={t('admin.mail.title')} end={add}>
        <span className="text-sm text-muted-foreground">{t.plural('admin.mail.count', domains.length)}</span>
      </Toolbar>
      <div className="grid gap-4">
        {domains.length === 0 ? (
          <EmptyNote title={t('admin.mail.empty')} action={add}>
            {t('admin.mail.emptyBody')}
          </EmptyNote>
        ) : (
          <TableCard>
            <DomainsTable domains={domains} onEnable={(domain, enabled) => run(async () => void (await httpApi.setMailDomainEnabled(domain.id, enabled)))} onAction={act} />
          </TableCard>
        )}
        <AddressesCard addresses={addresses} domains={domains} people={people} focus={focus} />
        <MailGuide />
      </div>
      {dialog?.kind === 'add' ? <AddDomainDialog onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === 'records' ? <DomainDialog key={dialog.setup.domain.id} setup={dialog.setup} onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === 'remove' || dialog?.kind === 'removeKey' ? (
        <ConfirmDialog
          title={t(dialog.kind === 'remove' ? 'admin.mail.removeTitle' : 'admin.mail.removeKeyTitle', { name: dialog.domain.name })}
          description={t(dialog.kind === 'remove' ? 'admin.mail.removeBody' : 'admin.mail.removeKeyBody')}
          confirmLabel={t(dialog.kind === 'remove' ? 'admin.mail.remove' : 'admin.mail.removeKey')}
          cancelLabel={t('common.cancel')}
          onConfirm={() => void confirm(dialog.domain, dialog.kind)}
          onCancel={() => setDialog(null)}
        />
      ) : null}
    </Page>
  )
}
