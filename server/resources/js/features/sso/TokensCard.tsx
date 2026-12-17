import { useState } from 'react'
import { router } from '@inertiajs/react'
import type { TokenUsageView } from '@/types/api'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { ConfirmDialog } from '@/ui/ConfirmDialog'
import { ListRow, RowList } from '@/ui/ListRow'
import { notify } from '@/ui/hooks/snackbar'
import { KeyRoundIcon } from 'lucide-react'

export function TokensCard({ users }: { users: TokenUsageView[] }) {
  const t = useT()
  const [target, setTarget] = useState<TokenUsageView | null>(null)
  const revoke = (user: TokenUsageView) =>
    router.delete(`/admin/security/users/${user.id}/tokens`, {
      preserveScroll: true,
      onSuccess: () => {
        setTarget(null)
        notify(t('admin.security.revoked'))
      },
    })
  return (
    <Card title={t('admin.security.tokensTitle')} description={t('admin.security.tokensBody')}>
      {users.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('admin.security.tokensNone')}</p>
      ) : (
        <RowList label={t('admin.security.tokensTitle')}>
          {users.map((user) => (
            <ListRow
              key={user.id}
              icon={KeyRoundIcon}
              title={user.displayName}
              description={t('admin.security.tokensOf', { apps: user.appPasswords, agents: user.agentTokens })}
              actions={
                <Button variant="text" onClick={() => setTarget(user)}>
                  {t('admin.security.revoke')}
                </Button>
              }
            />
          ))}
        </RowList>
      )}
      {target ? <ConfirmDialog title={t('admin.security.revokeTitle', { name: target.displayName })} description={t('admin.security.revokeBody')} confirmLabel={t('admin.security.revoke')} cancelLabel={t('common.cancel')} onConfirm={() => revoke(target)} onCancel={() => setTarget(null)} /> : null}
    </Card>
  )
}
