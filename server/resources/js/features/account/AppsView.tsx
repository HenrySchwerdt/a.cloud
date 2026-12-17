import { useReducer, useState } from 'react'
import { router } from '@inertiajs/react'
import type { AppTokenView } from '@/types/api'
import { httpApi } from '@/http/client'
import { useFormat, useT } from '@/i18n'
import { failureText } from '@/i18n/serverErrors'
import { Button, IconButton } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { CopyField } from '@/ui/CopyField'
import { ConfirmDialog } from '@/ui/ConfirmDialog'
import { Dialog } from '@/ui/Dialog'
import { TextField } from '@/ui/Fields'
import { ListRow, RowList } from '@/ui/ListRow'
import { notify } from '@/ui/hooks/snackbar'
import { AccountPage } from './AccountPage'
import { appsReducer, initialApps } from './appsState'
import { KeyRoundIcon, Trash2Icon } from 'lucide-react'

export function AppsView({ tokens }: { tokens: AppTokenView[] }) {
  const t = useT()
  const format = useFormat()
  const [revoking, setRevoking] = useState<AppTokenView | null>(null)
  const [state, dispatch] = useReducer(appsReducer, initialApps)
  const create = () => {
    if (state.creating || state.name.trim() === '') return
    dispatch({ type: 'submit' })
    httpApi.createToken({ name: state.name.trim() }).then(
      (created) => {
        dispatch({ type: 'created', token: created })
        router.reload({ only: ['tokens'] })
      },
      (failure) => dispatch({ type: 'failed', message: failureText(t, failure) }),
    )
  }
  return (
    <AccountPage title={t('account.apps.title')} lead={t('account.apps.lead')}>
      <Card title={t('account.apps.new')} description={t('account.apps.newBody')}>
        <form
          className="flex max-w-md items-start gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            create()
          }}
        >
          <TextField label={t('account.apps.name')} value={state.name} onChange={(event) => dispatch({ type: 'name', value: event.target.value })} error={state.error} helper={t('account.apps.nameHint')} />
          <Button type="submit" variant="filled" className="mt-5" disabled={state.creating || state.name.trim() === ''}>
            {t('account.apps.create')}
          </Button>
        </form>
      </Card>
      <Card title={t('account.apps.connected')} description={t('account.apps.connectedBody')}>
        {tokens.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('account.apps.empty.body')}</p>
        ) : (
          <RowList label={t('account.apps.connected')}>
            {tokens.map((token) => (
              <ListRow
                key={token.id}
                icon={KeyRoundIcon}
                title={token.name}
                description={`${t('account.apps.created', { date: format.date(token.createdAt) })} · ${token.lastUsedAt ? (token.lastIp ? t('account.apps.lastUsedFrom', { date: format.dateTime(token.lastUsedAt), ip: token.lastIp }) : t('account.apps.lastUsed', { date: format.dateTime(token.lastUsedAt) })) : t('account.apps.neverUsed')}`}
                actions={
                  <IconButton
                    icon={Trash2Icon}
                    label={t('account.apps.revoke', { name: token.name })}
                    onClick={() => setRevoking(token)}
                  />
                }
              />
            ))}
          </RowList>
        )}
      </Card>
      {revoking ? (
        <ConfirmDialog
          title={t('account.apps.confirm.title', { name: revoking.name })}
          description={t('account.apps.confirm.body')}
          confirmLabel={t('account.apps.confirm.action')}
          cancelLabel={t('common.cancel')}
          onCancel={() => setRevoking(null)}
          onConfirm={() =>
            router.delete(`/account/apps/${revoking.id}`, { preserveScroll: true, only: ['tokens'], onSuccess: () => notify(t('account.apps.revoked')), onFinish: () => setRevoking(null) })
          }
        />
      ) : null}
      {state.created ? (
        <Dialog
          open
          onOpenChange={(open) => (open ? undefined : dispatch({ type: 'dismiss' }))}
          title={t('account.apps.secret.title')}
          description={t('account.apps.secret.body')}
          actions={
            <Button variant="filled" onClick={() => dispatch({ type: 'dismiss' })}>
              {t('share.done')}
            </Button>
          }
        >
          <CopyField label={t('account.apps.secret.title')} value={state.created.secret} copyLabel={t('common.copy')} copiedLabel={t('account.apps.secret.copied')} failedLabel={t('error.generic')} />
        </Dialog>
      ) : null}
    </AccountPage>
  )
}
