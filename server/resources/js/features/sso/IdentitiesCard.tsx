import { router } from '@inertiajs/react'
import type { SecurityOverview } from '@/types/api'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { leaveTo } from '@/ui/hooks/leave'
import { Card } from '@/features/account'

export function IdentitiesCard({ security }: { security: SecurityOverview }) {
  const t = useT()
  const linked = security.identities.length
  return (
    <Card title={t('sso.identities.title')}>
      {linked === 0 ? <p>{t('sso.identities.none')}</p> : null}
      <ul>
        {security.identities.map((identity) => (
          <li key={identity.id}>
            {identity.provider} {identity.email ?? ''}
            <Button
              disabled={linked === 1 && !security.hasPassword}
              onClick={() =>
                router.delete(`/account/identities/${identity.id}`, {
                  preserveScroll: true,
                })
              }
            >
              {t('sso.identities.unlink')}
            </Button>
          </li>
        ))}
      </ul>
      {security.linkable.map((provider) => (
        <Button key={provider.slug} variant="outlined" onClick={() => leaveTo(`/account/sso/${provider.slug}/link`)}>
          {t('sso.identities.link', { name: provider.label })}
        </Button>
      ))}
    </Card>
  )
}
