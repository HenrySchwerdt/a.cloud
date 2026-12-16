import { router } from '@inertiajs/react'
import type { SsoConfirmView } from '@/types/api'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { AccountPage, Card } from '@/features/account'

export function ConfirmSsoView({ link }: { link: SsoConfirmView }) {
  const t = useT()
  return (
    <AccountPage title={t('sso.confirm.title')}>
      <Card>
        <p>
          {t('sso.confirm.text', {
            provider: link.provider,
            email: link.email ?? '',
          })}
        </p>
        <Button variant="filled" onClick={() => router.post('/account/sso/confirm')}>
          {t('sso.confirm.accept')}
        </Button>
        <Button onClick={() => router.delete('/account/sso/confirm')}>{t('sso.confirm.cancel')}</Button>
      </Card>
    </AccountPage>
  )
}
