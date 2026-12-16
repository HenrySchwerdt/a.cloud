import type { ContactView } from '@/types/api'
import { Button } from '@/ui/Button'
import { copyText } from '@/ui/hooks/clipboard'
import { notify } from '@/ui/hooks/snackbar'
import { useContactsT } from '../messages'
import { telHref } from '../model/display'
import { CopyIcon, MailIcon, PhoneIcon } from 'lucide-react'

export function QuickActions({ view }: { view: ContactView }) {
  const t = useContactsT()
  const email = view.emails[0]?.value
  const phone = view.phones[0]?.value
  if (!email && !phone) return null
  const copy = () => void copyText(email ?? phone ?? '').then((done) => notify(done ? t('con.copied') : t('con.copyFailed')))
  return (
    <div role="group" aria-label={t('con.quick.label')} className="flex gap-2">
      {email ? <Button variant="outlined" icon={MailIcon} href={`mailto:${email}`}>{t('con.quick.mail')}</Button> : null}
      {phone ? <Button variant="outlined" icon={PhoneIcon} href={telHref(phone)}>{t('con.quick.call')}</Button> : null}
      <Button variant="outlined" icon={CopyIcon} onClick={copy}>{t('con.quick.copy')}</Button>
    </div>
  )
}
