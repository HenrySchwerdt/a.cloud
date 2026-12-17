import type { HomeMail } from '@/types/api'
import { useFormat, useT } from '@/i18n'
import { RowItem, RowList } from '@/ui/RowList'
import { cn } from '@/ui/shadcn/utils'

export function HomeMailCard({ mail }: { mail: HomeMail }) {
  const t = useT()
  const format = useFormat()
  return (
    <section aria-labelledby="home-mail" className="grid content-start gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="home-mail" className="text-md font-semibold">
          {t('home.mail.title')}
        </h2>
        {mail.unseen > 0 ? <span className="text-xs text-muted-foreground">{t('home.mail.unseen', { count: mail.unseen })}</span> : null}
      </div>
      {mail.latest.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('home.mail.empty')}</p>
      ) : (
        <RowList label={t('home.mail.title')}>
          {mail.latest.map((row) => (
            <RowItem key={row.threadId} href={`/mail/folders/${row.mailboxId}?thread=${row.threadId}`} unread={row.unseen > 0}>
              <span className={cn('size-2 shrink-0 rounded-full', row.unseen > 0 ? 'bg-primary' : 'bg-transparent')} aria-hidden />
              <span className="w-32 shrink-0 truncate">{row.from}</span>
              <span className="min-w-0 flex-1 truncate">{row.subject}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{format.modified(row.sentAt)}</span>
            </RowItem>
          ))}
        </RowList>
      )}
    </section>
  )
}
