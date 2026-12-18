import { Head, Link, usePage } from '@inertiajs/react'
import { ChatUnavailable } from '@/features/chat/light'
import { MeetUnavailable } from '@/features/meet/light'
import SuiteLayout from '@/layouts/SuiteLayout'
import { PageTitle } from '@/ui/AppHeader'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { useT } from '@/i18n'
import { errorCopy } from './errorCopy'
import { CircleAlertIcon } from 'lucide-react'

type Props = { error?: { status: number; message: string } }

export default function Error({ error }: Props) {
  const t = useT()
  const page = usePage<{ me?: unknown }>()
  const status = error?.status ?? 500
  const url = page.url
  if (status === 404 && /^\/meet(\/|$|\?)/.test(url)) return <MeetUnavailable />
  if ((status === 403 || status === 404) && /^\/chat\/[^/?]/.test(url)) {
    return (
      <SuiteLayout>
        <Head title={t('app.chat')} />
        <ChatUnavailable />
      </SuiteLayout>
    )
  }
  const copy = errorCopy(status, Boolean(page.props.me), new URL(page.url, 'http://local').pathname)
  return (
    <>
      <Head title={`${status}`} />
      <main className="grid min-h-dvh place-items-center bg-background px-4 text-foreground">
        <div role="alert" className="grid max-w-sm justify-items-center gap-2 text-center">
          <span className="text-muted-foreground">
            <Icon icon={CircleAlertIcon} size={24} />
          </span>
          <PageTitle>{t(copy.title)}</PageTitle>
          <p className="text-sm text-muted-foreground">{t(copy.body)}</p>
          {copy.home ? (
            <Link href="/files">
              <Button variant="filled">{t('error.home')}</Button>
            </Link>
          ) : null}
        </div>
      </main>
    </>
  )
}
