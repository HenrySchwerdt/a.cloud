import { useState } from 'react'
import { Form, router } from '@inertiajs/react'
import { ChoiceGroup } from '@/ui/kit'
import type { ChallengeView } from '@/types/api'
import { identityApi } from '@/http/identity'
import { useT } from '@/i18n'
import { serverError } from '@/i18n/serverErrors'
import { Button } from '@/ui/Button'
import { TextField } from '@/ui/Fields'
import { Icon } from '@/ui/Icon'
import { getPasskey } from '@/ui/hooks/passkey'
import { AuthLayout, authStyles } from './AuthLayout'
import { CircleAlertIcon } from 'lucide-react'

type Method = 'code' | 'recovery' | 'passkey'

export function ChallengeForm({ challenge }: { challenge: ChallengeView }) {
  const t = useT()
  const [choice, setMethod] = useState<Method | null>(null)
  const method: Method = choice ?? (challenge.hasTotp ? 'code' : challenge.hasPasskey ? 'passkey' : 'recovery')
  const [failed, setFailed] = useState(false)
  const signInWithPasskey = async () => {
    try {
      const credential = await getPasskey(await identityApi.challengeOptions())
      router.post('/login/challenge/passkey', credential)
    } catch {
      setFailed(true)
    }
  }
  return (
    <AuthLayout title={t('challenge.title')} subtitle={t(method === 'passkey' ? 'challenge.subtitle.passkey' : method === 'recovery' ? 'challenge.subtitle.recovery' : 'challenge.subtitle.code')}>
      <ChoiceGroup label={t('challenge.methods')} value={method} onChange={(next) => { if (next === 'code' || next === 'passkey' || next === 'recovery') setMethod(next) }}
        options={[
          ...(challenge.hasTotp ? [{ id: 'code', label: t('challenge.method.code') }] : []),
          ...(challenge.hasPasskey ? [{ id: 'passkey', label: t('challenge.method.passkey') }] : []),
          { id: 'recovery', label: t('challenge.method.recovery') },
        ]} />
      {method === 'passkey' ? (
        <div className={authStyles.form}>
          {failed ? (
            <div className={authStyles.error} role="alert">
              <Icon icon={CircleAlertIcon} size={20} />
              {t('passkeys.failed')}
            </div>
          ) : null}
          <Button variant="filled" block onClick={() => void signInWithPasskey()}>
            {t('challenge.passkey')}
          </Button>
        </div>
      ) : (
        <Form action="/login/challenge" method="post" className={authStyles.form} resetOnError={['code']} key={method}>
          {({ errors, processing }) => (
            <>
              <TextField
                name="code"
                label={method === 'code' ? t('challenge.code') : t('challenge.recoveryCode')}
                autoComplete="one-time-code"
                inputMode={method === 'code' ? 'numeric' : 'text'}
                error={serverError(t, errors.code)}
                autoFocus
                required
              />
              <div className={authStyles.actions}>
                <Button type="submit" variant="filled" disabled={processing}>
                  {t('challenge.submit')}
                </Button>
              </div>
            </>
          )}
        </Form>
      )}
    </AuthLayout>
  )
}
