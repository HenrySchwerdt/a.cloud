import { useReducer } from 'react'
import Box from '@mui/material/Box'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import { HttpFailure } from '@/http/client'
import { identityApi } from '@/http/identity'
import { useT } from '@/i18n'
import { failureText } from '@/i18n/serverErrors'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { TextField } from '@/ui/Fields'
import { getPasskey } from '@/ui/hooks/passkey'
import { cancelConfirmation, finishConfirmation } from '@/http/confirmation'

type Method = 'password' | 'code' | 'passkey'
type State = { method: Method; secret: string; error: string | null; busy: boolean }
const initial: State = { method: 'password', secret: '', error: null, busy: false }
const merge = (state: State, change: Partial<State>): State => ({ ...state, ...change })

export default function ConfirmBody() {
  const t = useT()
  const [state, patch] = useReducer(merge, initial)
  const { method, secret, error, busy } = state
  const fail = (cause: unknown) => patch({ busy: false, error: cause instanceof HttpFailure ? failureText(t, cause) : t('confirm.failed') })
  const done = () => finishConfirmation()
  const submit = () => {
    patch({ busy: true, error: null })
    identityApi.confirm({ currentPassword: method === 'password' ? secret : null, code: method === 'code' ? secret : null }).then(done, fail)
  }
  const withPasskey = async () => {
    patch({ busy: true, error: null })
    try {
      const credential = await getPasskey(await identityApi.confirmPasskeyOptions())
      await identityApi.confirmPasskey(credential)
      done()
    } catch (cause) {
      fail(cause)
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : cancelConfirmation())}
      title={t('confirm.title')}
      width={460}
      actions={
        <>
          <Button onClick={cancelConfirmation}>{t('common.cancel')}</Button>
          <Button variant="filled" disabled={busy || (method !== 'passkey' && secret.trim() === '')} onClick={() => (method === 'passkey' ? void withPasskey() : submit())}>
            {method === 'passkey' ? t('confirm.passkey') : t('confirm.submit')}
          </Button>
        </>
      }
    >
      <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
        {t('confirm.dialog.lead')}
      </Typography>
      <ToggleButtonGroup exclusive fullWidth size="small" value={method} onChange={(_, next: Method | null) => (next ? patch({ method: next, secret: '', error: null }) : undefined)} aria-label={t('challenge.methods')} sx={{ mb: 2 }}>
        <ToggleButton value="password">{t('auth.password')}</ToggleButton>
        <ToggleButton value="code">{t('challenge.method.code')}</ToggleButton>
        <ToggleButton value="passkey">{t('challenge.method.passkey')}</ToggleButton>
      </ToggleButtonGroup>
      <Box component="form" onSubmit={(event) => { event.preventDefault(); if (method !== 'passkey' && secret.trim() !== '') submit() }}>
        {method === 'passkey' ? (
          <Typography variant="body2" color="text.secondary">
            {t('challenge.subtitle.passkey')}
          </Typography>
        ) : (
          <TextField
            label={method === 'password' ? t('account.security.current') : t('confirm.code')}
            type={method === 'password' ? 'password' : 'text'}
            value={secret}
            onChange={(event) => patch({ secret: event.target.value })}
            autoComplete={method === 'password' ? 'current-password' : 'one-time-code'}
            autoFocus
          />
        )}
        {error ? (
          <Typography variant="body2" color="error" role="alert" sx={{ mt: 1.5 }}>
            {error}
          </Typography>
        ) : null}
      </Box>
    </Dialog>
  )
}
