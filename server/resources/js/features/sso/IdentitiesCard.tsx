import { router } from '@inertiajs/react'
import type { SecurityOverview } from '@/types/api'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { ListRow, RowList } from '@/ui/ListRow'
import { leaveTo } from '@/ui/hooks/leave'
import { LinkIcon } from 'lucide-react'

export function IdentitiesCard({ security }: { security: SecurityOverview }) {
  const t = useT()
  const linked = security.identities.length
  if (linked === 0 && security.linkable.length === 0) return null
  return (
    <Card title={t('sso.identities.title')} description={t('sso.identities.body')}>
      {linked === 0 ? <p className="text-sm text-muted-foreground">{t('sso.identities.none')}</p> : null}
      {linked > 0 ? (
        <RowList label={t('sso.identities.title')}>
          {security.identities.map((identity) => (
            <ListRow
              key={identity.id}
              icon={LinkIcon}
              title={identity.provider}
              description={identity.email ?? undefined}
              trailing={
                <Button variant="text" compact disabled={linked === 1 && !security.hasPassword} onClick={() => router.delete(`/account/identities/${identity.id}`, { preserveScroll: true })}>
                  {t('sso.identities.unlink')}
                </Button>
              }
            />
          ))}
        </RowList>
      ) : null}
      {security.linkable.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {security.linkable.map((provider) => (
            <Button key={provider.slug} variant="outlined" onClick={() => leaveTo(`/account/sso/${provider.slug}/link`)}>
              {t('sso.identities.link', { name: provider.label })}
            </Button>
          ))}
        </div>
      ) : null}
    </Card>
  )
}
