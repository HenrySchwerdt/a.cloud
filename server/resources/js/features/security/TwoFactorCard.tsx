import { useReducer } from 'react'
import { router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import { StatusChip } from '@/ui/kit'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import Typography from '@mui/material/Typography'
import type { SecurityOverview, TotpSetup as Setup } from '@/types/api'
import { identityApi } from '@/http/identity'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { Icon } from '@/ui/Icon'
import { TextField } from '@/ui/Fields'
import { Card } from '@/features/account'
import { PasskeysCard } from './PasskeysCard'
import { RecoveryCodes } from './RecoveryCodes'
import { TotpSetup } from './TotpSetup'
import { InfoIcon, LockIcon, ShieldIcon } from 'lucide-react'

type Ask = 'recovery' | 'remove' | null
type State = { setup: Setup | null; password: string; codes: string[]; failed: boolean; asking: Ask }
const initial: State = { setup: null, password: '', codes: [], failed: false, asking: null }
const merge = (state: State, change: Partial<State>): State => ({ ...state, ...change })

export function TwoFactorCard({ security }: { security: SecurityOverview }) {
  const t = useT()
  const [state, patch] = useReducer(merge, initial)
  const { setup, password, codes, failed, asking } = state
  const setSetup = (next: Setup | null) => patch({ setup: next })
  const setPassword = (next: string) => patch({ password: next })
  const setCodes = (next: string[]) => patch({ codes: next })
  const setFailed = (next: boolean) => patch({ failed: next })
  const setAsking = (next: Ask) => patch({ asking: next })
  const run = () => {
    if (asking === 'remove') {
      router.delete('/account/security/totp', { preserveScroll: true, onSuccess: () => setAsking(null), onError: () => setFailed(true) })
      return
    }
    identityApi.regenerateRecovery().then(
      (result) => {
        setCodes(result.codes)
        setAsking(null)
        setFailed(false)
      },
      () => setFailed(true),
    )
  }
  const submit = () => {
    const secret = password === '' ? null : password
    identityApi
      .confirm({ currentPassword: security.hasPassword ? secret : null, code: security.hasPassword ? null : secret })
      .then(run, () => setFailed(true))
  }
  const close = () => {
    setAsking(null)
    setPassword('')
    setFailed(false)
  }
  return (
    <>
      <Card title={t('twofactor.title')}>
        <Box sx={{ display: 'grid', gap: 2 }}>
          {security.mustEnroll ? (
            <StatusChip tone="warning" icon={<Icon icon={InfoIcon} size={18} />} label={t('twofactor.required')} />
          ) : null}
          <Typography variant="body2" color="text.secondary">
            {t('twofactor.policy', { policy: security.twoFactorPolicy })}
          </Typography>
          <List disablePadding>
            <ListItem
              disableGutters
              secondaryAction={
                security.totpEnabled ? (
                  <Button variant="text" onClick={() => setAsking('remove')}>
                    {t('twofactor.totp.remove')}
                  </Button>
                ) : (
                  <Button variant="tonal" onClick={() => void identityApi.beginTotp().then(setSetup)}>
                    {t('twofactor.totp.start')}
                  </Button>
                )
              }
            >
              <ListItemIcon>
                <Icon icon={ShieldIcon} size={24} />
              </ListItemIcon>
              <ListItemText primary={t('twofactor.totp.name')} secondary={security.totpEnabled ? t('twofactor.totp.on') : t('twofactor.totp.off')} />
            </ListItem>
            {security.totpEnabled ? (
              <ListItem
                disableGutters
                secondaryAction={
                  <Button variant="text" onClick={() => setAsking('recovery')}>
                    {t('twofactor.recovery.new')}
                  </Button>
                }
              >
                <ListItemIcon>
                  <Icon icon={LockIcon} size={24} />
                </ListItemIcon>
                <ListItemText primary={t('twofactor.recovery.name')} secondary={t('twofactor.recovery.left', { n: security.recoveryRemaining })} />
              </ListItem>
            ) : null}
          </List>
        </Box>
      </Card>
      <PasskeysCard security={security} />
      {setup ? <TotpSetup setup={setup} onClose={() => setSetup(null)} /> : null}
      {asking ? (
        <Dialog
          open
          onOpenChange={(open) => (open ? undefined : close())}
          title={asking === 'remove' ? t('twofactor.totp.remove') : t('twofactor.recovery.new')}
          actions={
            <>
              <Button onClick={close}>{t('common.cancel')}</Button>
              <Button variant={asking === 'remove' ? 'danger' : 'filled'} onClick={submit}>
                {t('twofactor.confirmAction')}
              </Button>
            </>
          }
        >
          {security.hasPassword ? (
            <TextField label={t('account.security.current')} type="password" value={password} onChange={(event) => setPassword(event.target.value)} error={failed ? t('twofactor.failed') : null} autoFocus />
          ) : (
            <TextField label={t('confirm.code')} value={password} onChange={(event) => setPassword(event.target.value)} error={failed ? t('twofactor.failed') : null} autoFocus />
          )}
        </Dialog>
      ) : null}
      {codes.length > 0 ? (
        <Dialog open onOpenChange={(open) => (open ? undefined : setCodes([]))} title={t('twofactor.recovery.new')} actions={<Button variant="filled" onClick={() => setCodes([])}>{t('twofactor.done')}</Button>}>
          <RecoveryCodes codes={codes} />
        </Dialog>
      ) : null}
    </>
  )
}
