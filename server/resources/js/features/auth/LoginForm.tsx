import { useState } from 'react'
import { Form, usePage } from '@inertiajs/react'
import type { LoginOptions } from '@/types/api'
import { PasskeyLogin, SsoButtons } from '@/features/sso'
import { useT } from '@/i18n'
import { serverError } from '@/i18n/serverErrors'
import { Button } from '@/ui/Button'
import { Callout } from '@/ui/Callout'
import { Checkbox, TextField } from '@/ui/Fields'
import { AuthLayout } from './AuthLayout'

function Divider({ label }: { label: string }) {
  return (
    <div role="separator" className="flex items-center gap-3 text-xs text-subtle">
      <span className="h-px flex-1 bg-border" />
      {label}
      <span className="h-px flex-1 bg-border" />
    </div>
  )
}

export function LoginForm({ login }: { login: LoginOptions }) {
  const t = useT()
  const [name, setName] = useState('')
  const { product } = usePage().props
  const emergency = usePage().url.includes('emergency=1')
  const showForm = !login.ssoOnly || emergency
  const failure = serverError(t, login.error)
  return (
    <AuthLayout title={t('auth.login.title', { product })} subtitle={t('auth.login.subtitle')}>
      {failure ? <Callout tone="warning">{failure}</Callout> : null}
      {showForm ? (
        <Form
          action="/login"
          method="post"
          className="grid gap-3"
          resetOnError={['password']}
          transform={(data) => ({ login: String(data.login ?? '').trim(), password: String(data.password ?? ''), remember: data.remember !== undefined })}
        >
          {({ errors, processing }) => (
            <>
              {errors.login || errors.password ? <Callout tone="warning">{serverError(t, errors.login ?? errors.password)}</Callout> : null}
              <TextField name="login" label={t('auth.login.name')} value={name} onChange={(event) => setName(event.target.value)} autoComplete="username webauthn" autoFocus required />
              <TextField name="password" type="password" label={t('auth.password')} autoComplete="current-password" required />
              <Checkbox name="remember" label={t('auth.login.remember')} defaultChecked />
              <Button type="submit" variant="filled" block disabled={processing}>
                {processing ? t('auth.login.pending') : t('auth.login.submit')}
              </Button>
            </>
          )}
        </Form>
      ) : null}
      {showForm || login.sso.length > 0 ? (
        <div className="grid gap-3">
          {showForm ? (
            <>
              <Divider label={t('auth.or')} />
              <PasskeyLogin login={name} />
            </>
          ) : null}
          {login.sso.length > 0 ? <SsoButtons providers={login.sso} /> : null}
        </div>
      ) : null}
      {login.ssoOnly && !emergency ? (
        <Button variant="text" href="/login?emergency=1">
          {t('sso.emergency')}
        </Button>
      ) : null}
    </AuthLayout>
  )
}
