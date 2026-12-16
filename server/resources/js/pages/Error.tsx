import { Head, Link } from '@inertiajs/react'
import { EmptyState } from '@/ui/EmptyState'
import { Button } from '@/ui/Button'
import { useT } from '@/i18n'
import { CircleAlertIcon } from 'lucide-react'

type Props = { error?: { status: number; message: string } }

export default function Error({ error }: Props) {
  const t = useT()
  const status = error?.status ?? 500
  return (
    <>
      <Head title={`${status}`} />
      <main style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center' }}>
        <EmptyState
          icon={CircleAlertIcon}
          role="alert"
          title={status === 404 ? t('error.notFound.title') : status === 403 ? t('error.forbidden.title') : t('error.generic.title')}
          body={status === 404 ? t('error.notFound.body') : status === 403 ? t('error.forbidden') : t('error.generic')}
          action={
            <Link href="/files">
              <Button variant="filled">{t('error.home')}</Button>
            </Link>
          }
        />
      </main>
    </>
  )
}
