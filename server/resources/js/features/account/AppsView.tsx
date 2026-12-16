import { useReducer } from 'react'
import { router } from '@inertiajs/react'
import type { AppTokenView } from '@/types/api'
import { httpApi } from '@/http/client'
import { useFormat, useT } from '@/i18n'
import { Button, IconButton } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { TextField } from '@/ui/Fields'
import { Icon } from '@/ui/Icon'
import { EmptyState } from '@/ui/EmptyState'
import { copyText } from '@/ui/hooks/clipboard'
import { notify } from '@/ui/hooks/snackbar'
import { AccountPage, Card } from './AccountPage'
import { appsReducer, initialApps } from './appsState'
import styles from './account.module.css'
import { failureText } from '@/i18n/serverErrors'
import { KeyRoundIcon, LockIcon, Trash2Icon } from 'lucide-react'

export function AppsView({ tokens }: { tokens: AppTokenView[] }) {
  const t = useT()
  const format = useFormat()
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
      <Card title={t('account.apps.new')}>
        <form
          className={styles.inline}
          onSubmit={(event) => {
            event.preventDefault()
            create()
          }}
        >
          <TextField
            className={styles.grow}
            label={t('account.apps.name')}
            value={state.name}
            onChange={(event) => dispatch({ type: 'name', value: event.target.value })}
            error={state.error}
            helper={t('account.apps.nameHint')}
          />
          <Button type="submit" variant="filled" disabled={state.creating || state.name.trim() === ''}>
            {t('account.apps.create')}
          </Button>
        </form>
      </Card>
      <Card title={t('account.apps.connected')}>
        {tokens.length === 0 ? (
          <EmptyState icon={LockIcon} title={t('account.apps.empty.title')} body={t('account.apps.empty.body')} />
        ) : (
          <ul className={styles.rows}>
            {tokens.map((token) => (
              <li key={token.id} className={styles.rowItem}>
                <span className={styles.rowIcon}>
                  <Icon icon={KeyRoundIcon} size={20} />
                </span>
                <div className={styles.grow}>
                  <strong>{token.name}</strong>
                  <p className={styles.muted}>
                    {t('account.apps.created', { date: format.date(token.createdAt) })} ·{' '}
                    {token.lastUsedAt ? t('account.apps.lastUsed', { date: format.dateTime(token.lastUsedAt) }) : t('account.apps.neverUsed')}
                  </p>
                </div>
                <IconButton
                  icon={Trash2Icon}
                  label={t('account.apps.revoke', { name: token.name })}
                  onClick={() =>
                    router.delete(`/account/apps/${token.id}`, {
                      preserveScroll: true,
                      only: ['tokens'],
                      onSuccess: () => notify(t('account.apps.revoked')),
                    })
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </Card>
      {state.created ? (
        <Dialog
          open
          onOpenChange={(open) => (open ? undefined : dispatch({ type: 'dismiss' }))}
          title={t('account.apps.secret.title')}
          description={t('account.apps.secret.body')}
          actions={
            <>
              <Button
                onClick={() => {
                  if (state.created) void copyText(state.created.secret).then(() => notify(t('account.apps.secret.copied')))
                }}
              >
                {t('account.apps.secret.copy')}
              </Button>
              <Button variant="filled" onClick={() => dispatch({ type: 'dismiss' })}>
                {t('share.done')}
              </Button>
            </>
          }
        >
          <code className={styles.secret}>{state.created.secret}</code>
        </Dialog>
      ) : null}
    </AccountPage>
  )
}
