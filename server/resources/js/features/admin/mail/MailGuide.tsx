import { useT, type MessageKey } from '@/i18n'
import { Card } from '@/ui/Card'

const TERMS: readonly (readonly [MessageKey, MessageKey])[] = [
  ['admin.mail.purpose.mx', 'admin.mail.guide.mx'],
  ['admin.mail.purpose.spf', 'admin.mail.guide.spf'],
  ['admin.mail.purpose.dkim', 'admin.mail.guide.dkim'],
  ['admin.mail.purpose.dmarc', 'admin.mail.guide.dmarc'],
]

export function MailGuide() {
  const t = useT()
  return (
    <Card title={t('admin.mail.guide.title')} description={t('admin.mail.guide.body')}>
      <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
        {TERMS.map(([term, text]) => (
          <div key={term} className="contents">
            <dt className="font-medium">{t(term)}</dt>
            <dd className="text-muted-foreground sm:col-span-3">{t(text)}</dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}
