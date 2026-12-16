import { useState } from 'react'
import { Form, usePage } from '@inertiajs/react'
import Divider from '@mui/material/Divider'
import type { LoginOptions } from '@/types/api'
import { PasskeyLogin, SsoButtons } from '@/features/sso'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Checkbox, TextField } from '@/ui/Fields'
import { Icon } from '@/ui/Icon'
import { serverError } from '@/i18n/serverErrors'
import { AuthLayout, authStyles } from './AuthLayout'
import { CircleAlertIcon } from 'lucide-react'

export function LoginForm({ login }: { login: LoginOptions }) {
  const t = useT()
  const [name, setName] = useState('')
  const { product } = usePage().props
  const emergency = usePage().url.includes('emergency=1')
  const showForm = !login.ssoOnly || emergency
  const failure = serverError(t, login.error)
  return (
    <AuthLayout title={t('auth.login.title', { product })} subtitle={t('auth.login.subtitle')}>
      {failure ? (
        <div className={authStyles.error} role="alert">
          <Icon icon={CircleAlertIcon} size={20} />
          {failure}
        </div>
      ) : null}
      {showForm ? (
        <Form
          action="/login"
          method="post"
          className={authStyles.form}
          resetOnError={['password']}
          transform={(data) => ({
            login: String(data.login ?? '').trim(),
            password: String(data.password ?? ''),
            remember: data.remember !== undefined,
          })}
        >
          {({ errors, processing }) => (
            <>
              {errors.login || errors.password ? (
                <div className={authStyles.error} role="alert">
                  <Icon icon={CircleAlertIcon} size={20} />
                  {serverError(t, errors.login ?? errors.password)}
                </div>
              ) : null}
              <TextField name="login" label={t('auth.login.name')} value={name} onChange={(event) => setName(event.target.value)} autoComplete="username webauthn" autoFocus required />
              <TextField name="password" type="password" label={t('auth.password')} autoComplete="current-password" required />
              <Checkbox name="remember" label={t('auth.login.remember')} defaultChecked />
              <div className={authStyles.actions}>
                <Button type="submit" variant="filled" disabled={processing}>
                  {processing ? t('auth.login.pending') : t('auth.login.submit')}
                </Button>
              </div>
            </>
          )}
        </Form>
      ) : null}
      {showForm ? (
        <>
          <Divider sx={{ my: 3 }}>{t('auth.or')}</Divider>
          <PasskeyLogin login={name} />
        </>
      ) : null}
      {login.sso.length > 0 ? (
        <>
          <SsoButtons providers={login.sso} />
        </>
      ) : null}
      {login.ssoOnly && !emergency ? (
        <Button variant="text" href="/login?emergency=1">
          {t('sso.emergency')}
        </Button>
      ) : null}
    </AuthLayout>
  )
}
