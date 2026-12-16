import { useReducer } from 'react'
import { router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import Step from '@mui/material/Step'
import StepLabel from '@mui/material/StepLabel'
import Stepper from '@mui/material/Stepper'
import Typography from '@mui/material/Typography'
import type { TotpSetup as Setup } from '@/types/api'
import { identityApi } from '@/http/identity'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { TextField } from '@/ui/Fields'
import { RecoveryCodes } from './RecoveryCodes'

type Props = { setup: Setup; onClose: () => void }
type State = { step: number; code: string; codes: string[]; failed: boolean }
const initial: State = { step: 0, code: '', codes: [], failed: false }
const merge = (state: State, change: Partial<State>): State => ({ ...state, ...change })

export function TotpSetup({ setup, onClose }: Props) {
  const t = useT()
  const [state, patch] = useReducer(merge, initial)
  const { step, code, codes, failed } = state
  const setStep = (next: number) => patch({ step: next })
  const setCode = (next: string) => patch({ code: next })
  const confirm = () =>
    identityApi.confirmTotp({ code }).then(
      (result) => {
        patch({ codes: result.codes, failed: false, step: 2 })
        router.reload({ only: ['security'] })
      },
      () => patch({ failed: true }),
    )
  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={t('twofactor.totp.start')}
      width={560}
      actions={
        step === 0 ? (
          <>
            <Button onClick={onClose}>{t('common.cancel')}</Button>
            <Button variant="filled" onClick={() => setStep(1)}>
              {t('admin.sso.next')}
            </Button>
          </>
        ) : step === 1 ? (
          <>
            <Button onClick={() => setStep(0)}>{t('common.back')}</Button>
            <Button variant="filled" disabled={code.trim() === ''} onClick={() => void confirm()}>
              {t('twofactor.totp.confirm')}
            </Button>
          </>
        ) : (
          <Button variant="filled" onClick={onClose}>
            {t('twofactor.done')}
          </Button>
        )
      }
    >
      <Stepper activeStep={step} alternativeLabel sx={{ mb: 3 }}>
        {[t('twofactor.step.scan'), t('twofactor.step.confirm'), t('twofactor.step.codes')].map((label) => (
          <Step key={label}>
            <StepLabel>{label}</StepLabel>
          </Step>
        ))}
      </Stepper>
      {step === 0 ? (
        <Box sx={{ display: 'grid', justifyItems: 'center', gap: 2 }}>
          <Typography variant="body1" color="text.secondary" sx={{ textAlign: 'center' }}>
            {t('twofactor.scan.hint')}
          </Typography>
          <Box component="img" src={setup.qrDataUri} alt={t('twofactor.totp.qr')} width={200} height={200} sx={{ borderRadius: 3, backgroundColor: '#fff', p: 1 }} />
          <Typography variant="body2" color="text.secondary" sx={{ fontFamily: 'ui-monospace, Menlo, monospace', letterSpacing: 1, wordBreak: 'break-all' }}>
            {setup.secret}
          </Typography>
        </Box>
      ) : null}
      {step === 1 ? (
        <Box sx={{ display: 'grid', gap: 2, pt: 1 }}>
          <Typography variant="body1" color="text.secondary">
            {t('twofactor.confirm.hint')}
          </Typography>
          <TextField label={t('challenge.code')} value={code} onChange={(event) => setCode(event.target.value)} autoComplete="one-time-code" error={failed ? t('twofactor.failed') : null} autoFocus />
        </Box>
      ) : null}
      {step === 2 ? <RecoveryCodes codes={codes} /> : null}
    </Dialog>
  )
}
