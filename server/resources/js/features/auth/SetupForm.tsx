import { useForm, usePage } from '@inertiajs/react'
import { MIN_PASSWORD_LENGTH } from '@/limits'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { TextField } from '@/ui/Fields'
import { AuthLayout, authStyles } from './AuthLayout'
import { serverError } from '@/i18n/serverErrors'

export function SetupForm() {
  const t = useT()
  const { product } = usePage().props
  const form = useForm({ displayName: '', username: '', password: '', confirm: '' })
  const { data, setData, errors, processing } = form
  const tooShort = data.password.length > 0 && data.password.length < MIN_PASSWORD_LENGTH
  const mismatch = data.confirm.length > 0 && data.confirm !== data.password
  return (
    <AuthLayout title={t('auth.setup.title', { product })} subtitle={t('auth.setup.subtitle')}>
      <form
        className={authStyles.form}
        onSubmit={(event) => {
          event.preventDefault()
          if (tooShort || mismatch || data.password.length === 0) return
          form.transform((values) => ({ username: values.username.trim(), displayName: values.displayName.trim(), password: values.password }))
          form.post('/setup', { onFinish: () => form.reset('password', 'confirm') })
        }}
      >
        <TextField
          label={t('auth.setup.displayName')}
          value={data.displayName}
          onChange={(event) => setData('displayName', event.target.value)}
          autoComplete="name"
          error={serverError(t, errors.displayName)}
          autoFocus
          required
        />
        <TextField
          label={t('auth.setup.username')}
          value={data.username}
          onChange={(event) => setData('username', event.target.value)}
          autoComplete="username"
          error={serverError(t, errors.username)}
          required
        />
        <TextField
          label={t('auth.password')}
          type="password"
          value={data.password}
          onChange={(event) => setData('password', event.target.value)}
          autoComplete="new-password"
          helper={t('auth.setup.passwordHint', { n: MIN_PASSWORD_LENGTH })}
          error={tooShort ? t('auth.setup.passwordShort', { n: MIN_PASSWORD_LENGTH }) : (serverError(t, errors.password))}
          required
        />
        <TextField
          label={t('auth.setup.confirm')}
          type="password"
          value={data.confirm}
          onChange={(event) => setData('confirm', event.target.value)}
          autoComplete="new-password"
          error={mismatch ? t('auth.setup.mismatch') : null}
          required
        />
        <div className={authStyles.actions}>
          <Button type="submit" variant="filled" disabled={processing}>
            {t('auth.setup.submit')}
          </Button>
        </div>
      </form>
    </AuthLayout>
  )
}
