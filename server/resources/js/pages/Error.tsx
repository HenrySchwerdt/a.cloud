import { Head, Link, usePage } from '@inertiajs/react'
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
  const copy = errorCopy(status, Boolean(page.props.me), new URL(page.url, 'http://local').pathname)
  return (
    <>
      <Head title={`${status}`} />
      <main className="grid min-h-dvh place-items-center bg-background px-4 text-foreground">
        <div role="alert" className="grid max-w-sm justify-items-center gap-2 text-center">
          <span className="text-muted-foreground">
            <Icon icon={CircleAlertIcon} size={24} />
          </span>
          <h1 className="text-xl font-semibold">{t(copy.title)}</h1>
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
