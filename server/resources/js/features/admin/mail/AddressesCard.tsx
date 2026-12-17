import { useState } from 'react'
import { router } from '@inertiajs/react'
import type { MailAddressView, MailDomainView, Person } from '@/types/api'
import { useMailT } from '@/features/mail/light'
import { useT } from '@/i18n'
import { failureText } from '@/i18n/serverErrors'
import { Button, IconButton } from '@/ui/Button'
import { ConfirmDialog } from '@/ui/ConfirmDialog'
import { EmptyNote } from '@/ui/EmptyNote'
import { notify, notifyError } from '@/ui/hooks/snackbar'
import { TableCard } from '@/ui/TableCard'
import { Toolbar } from '@/ui/Toolbar'
import { Tag } from '@/ui/kit'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/ui/shadcn/table'
import { AddressDialog } from './AddressDialog'
import { addressApi } from './addressApi'
import { PlusIcon, Trash2Icon } from 'lucide-react'

type Props = { addresses: readonly MailAddressView[]; domains: readonly MailDomainView[]; people: readonly Person[]; focus: number | null }

export function AddressesCard({ addresses, domains, people, focus }: Props) {
  const t = useT()
  const m = useMailT()
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState<MailAddressView | null>(null)
  const shown = focus === null ? addresses : addresses.filter((address) => address.userId === focus)
  const person = people.find((entry) => entry.id === focus) ?? null
  async function remove(address: MailAddressView): Promise<void> {
    try {
      await addressApi.remove(address.id)
      router.reload({ only: ['addresses'] })
      notify(m('mail.admin.removed'))
    } catch (failure) {
      notifyError(failureText(t, failure))
    }
    setRemoving(null)
  }
  const add = (
    <Button variant="filled" icon={PlusIcon} disabled={domains.length === 0} onClick={() => setAdding(true)}>
      {m('mail.admin.add')}
    </Button>
  )
  return (
    <section aria-label={m('mail.admin.title')} className="grid gap-2">
      <Toolbar label={m('mail.admin.title')} end={add}>
        <h2 className="text-md font-semibold">{person ? m('mail.admin.titleFor', { name: person.displayName }) : m('mail.admin.title')}</h2>
        {person ? (
          <Button compact onClick={() => router.get('/admin/mail', {}, { preserveScroll: true })}>
            {m('mail.admin.showAll')}
          </Button>
        ) : null}
      </Toolbar>
      {shown.length === 0 ? (
        <EmptyNote title={m('mail.admin.empty')}>{domains.length === 0 ? m('mail.admin.needDomain') : m('mail.admin.emptyBody')}</EmptyNote>
      ) : (
        <TableCard>
          <Table aria-label={m('mail.admin.title')}>
            <TableHeader>
              <TableRow>
                <TableHead>{m('mail.admin.address')}</TableHead>
                <TableHead>{m('mail.admin.person')}</TableHead>
                <TableHead>{m('mail.admin.kind')}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((address) => (
                <TableRow key={address.id}>
                  <TableCell className="text-base">{address.address}</TableCell>
                  <TableCell className="text-muted-foreground">{address.userName}</TableCell>
                  <TableCell>{address.kind === 'primary' ? <Tag strong>{m('mail.admin.primary')}</Tag> : <Tag>{m('mail.admin.alias')}</Tag>}</TableCell>
                  <TableCell className="w-12 text-right">
                    <IconButton small icon={Trash2Icon} label={m('mail.admin.remove', { address: address.address })} onClick={() => setRemoving(address)} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableCard>
      )}
      {adding ? <AddressDialog domains={domains} people={people} fixed={person} onClose={() => setAdding(false)} /> : null}
      {removing ? (
        <ConfirmDialog
          title={m('mail.admin.removeTitle', { address: removing.address })}
          description={m('mail.admin.removeBody')}
          confirmLabel={m('mail.admin.removeConfirm')}
          cancelLabel={t('common.cancel')}
          onConfirm={() => void remove(removing)}
          onCancel={() => setRemoving(null)}
        />
      ) : null}
    </section>
  )
}
