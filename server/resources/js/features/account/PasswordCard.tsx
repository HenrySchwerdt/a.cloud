import { useForm } from '@inertiajs/react'
import { MIN_PASSWORD_LENGTH } from '@/limits'
import { notify } from '@/ui/hooks/snackbar'
import { tNow, useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { TextField } from '@/ui/Fields'
import { Card } from './AccountPage'
import styles from './account.module.css'
import { serverError } from '@/i18n/serverErrors'

export function PasswordCard() {
  const t = useT()
  const form = useForm({ currentPassword: '', newPassword: '', confirm: '' })
  const { data, setData, errors, processing } = form
  const tooShort = data.newPassword.length > 0 && data.newPassword.length < MIN_PASSWORD_LENGTH
  const mismatch = data.confirm.length > 0 && data.confirm !== data.newPassword
  return (
    <Card title={t('account.security.password')}>
        <form
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault()
            if (tooShort || mismatch || data.newPassword.length === 0) return
            form.transform((values) => ({ currentPassword: values.currentPassword, newPassword: values.newPassword }))
            form.put('/account/password', {
              preserveScroll: true,
              onSuccess: () => {
                form.reset()
                notify(tNow('account.security.changed'))
              },
              onError: () => form.reset('newPassword', 'confirm'),
            })
          }}
        >
          <TextField
            label={t('account.security.current')}
            type="password"
            autoComplete="current-password"
            value={data.currentPassword}
            onChange={(event) => setData('currentPassword', event.target.value)}
            error={serverError(t, errors.currentPassword)}
            required
          />
          <TextField
            label={t('account.security.new')}
            type="password"
            autoComplete="new-password"
            value={data.newPassword}
            onChange={(event) => setData('newPassword', event.target.value)}
            helper={t('auth.setup.passwordHint', { n: MIN_PASSWORD_LENGTH })}
            error={tooShort ? t('auth.setup.passwordShort', { n: MIN_PASSWORD_LENGTH }) : (serverError(t, errors.newPassword))}
            required
          />
          <TextField
            label={t('auth.setup.confirm')}
            type="password"
            autoComplete="new-password"
            value={data.confirm}
            onChange={(event) => setData('confirm', event.target.value)}
            error={mismatch ? t('auth.setup.mismatch') : null}
            required
          />
          <div className={styles.actions}>
            <Button type="submit" variant="filled" disabled={processing}>
              {t('account.security.submit')}
            </Button>
          </div>
        </form>
      </Card>
  )
}
