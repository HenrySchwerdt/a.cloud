import { Head, Link, usePage } from '@inertiajs/react'
import { ChatUnavailable } from '@/features/chat/light'
import { MeetUnavailable } from '@/features/meet/light'
import SuiteLayout from '@/layouts/SuiteLayout'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { useT } from '@/i18n'
import { CircleAlertIcon } from 'lucide-react'

type Props = { error?: { status: number; message: string } }

export default function Error({ error }: Props) {
  const t = useT()
  const status = error?.status ?? 500
  const { url } = usePage()
  if (status === 404 && /^\/meet(\/|$|\?)/.test(url)) return <MeetUnavailable />
  if ((status === 403 || status === 404) && /^\/chat\/[^/?]/.test(url)) {
    return (
      <SuiteLayout>
        <Head title={t('app.chat')} />
        <ChatUnavailable />
      </SuiteLayout>
    )
  }
  return (
    <>
      <Head title={`${status}`} />
      <main className="grid min-h-dvh place-items-center bg-background px-4 text-foreground">
        <div role="alert" className="grid max-w-sm justify-items-center gap-2 text-center">
          <span className="text-muted-foreground">
            <Icon icon={CircleAlertIcon} size={24} />
          </span>
          <h1 className="text-xl font-semibold">{status === 404 ? t('error.notFound.title') : status === 403 ? t('error.forbidden.title') : t('error.generic.title')}</h1>
          <p className="text-sm text-muted-foreground">{status === 404 ? t('error.notFound.body') : status === 403 ? t('error.forbidden') : t('error.generic')}</p>
          <Link href="/files">
            <Button variant="filled">{t('error.home')}</Button>
          </Link>
        </div>
      </main>
    </>
  )
}
