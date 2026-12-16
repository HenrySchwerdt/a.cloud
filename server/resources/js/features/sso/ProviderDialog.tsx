import { useState } from 'react'
import { useForm } from '@inertiajs/react'
import Box from '@mui/material/Box'
import Step from '@mui/material/Step'
import StepLabel from '@mui/material/StepLabel'
import Stepper from '@mui/material/Stepper'
import Typography from '@mui/material/Typography'
import { useT } from '@/i18n'
import { serverError } from '@/i18n/serverErrors'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { Checkbox, TextField } from '@/ui/Fields'
import { CopyField } from './CopyField'
import { requestOf, type ProviderDraft } from './draft'

type Props = { initial: ProviderDraft; id: number | null; callback: string | null; onClose: () => void }
type TextName = 'slug' | 'label' | 'issuer' | 'clientId' | 'clientSecret' | 'scopes' | 'allowedDomains' | 'allowedGroups' | 'claimUsername' | 'claimDisplayName' | 'claimEmail' | 'adminValues'
type OptionalName = 'claimQuota' | 'claimGroups' | 'claimAdmin'
type FlagName = 'isEnabled' | 'autoCreate' | 'linkByVerifiedEmail' | 'syncGroups' | 'providerHandlesSecondFactor'

export function ProviderDialog({ initial, id, callback, onClose }: Props) {
  const t = useT()
  const form = useForm(initial)
  const { data, setData, errors, processing } = form
  const [step, setStep] = useState(0)
  const steps = [t('admin.sso.step.connection'), t('admin.sso.step.access'), t('admin.sso.step.mapping')]
  const text = (name: TextName, label: string, helper?: string) => (
    <TextField label={label} name={name} value={data[name] ?? ''} helper={helper} error={serverError(t, errors[name])} onChange={(event) => setData(name, event.target.value)} />
  )
  const optional = (name: OptionalName, label: string) => <TextField label={label} value={data[name] ?? ''} onChange={(event) => setData(name, event.target.value)} />
  const flag = (name: FlagName, label: string) => <Checkbox label={label} checked={data[name]} onChange={(event) => setData(name, event.target.checked)} />
  const last = step === steps.length - 1
  const save = () => {
    form.transform(requestOf)
    const options = { preserveScroll: true, onSuccess: onClose }
    if (id === null) form.post('/admin/sso/providers', options)
    else form.put(`/admin/sso/providers/${id}`, options)
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={id === null ? t('admin.sso.new') : t('admin.sso.edit')}
      width={640}
      actions={
        <>
          <Button onClick={onClose}>{t('sso.confirm.cancel')}</Button>
          {step > 0 ? <Button onClick={() => setStep(step - 1)}>{t('common.back')}</Button> : null}
          {last ? (
            <Button variant="filled" disabled={processing} onClick={save}>
              {t('admin.sso.save')}
            </Button>
          ) : (
            <Button variant="filled" onClick={() => setStep(step + 1)}>
              {t('admin.sso.next')}
            </Button>
          )}
        </>
      }
    >
      <Stepper activeStep={step} alternativeLabel sx={{ mb: 3 }}>
        {steps.map((label) => (
          <Step key={label}>
            <StepLabel>{label}</StepLabel>
          </Step>
        ))}
      </Stepper>
      <Box sx={{ display: 'grid', gap: 2, pt: 1 }}>
        {step === 0 ? (
          <>
            {callback ? <CopyField label={t('admin.sso.callbackLabel')} value={callback} /> : <Typography variant="body2" color="text.secondary">{t('admin.sso.callbackLater')}</Typography>}
            {text('label', t('admin.sso.label'))}
            {text('slug', t('admin.sso.slug'))}
            {text('issuer', t('admin.sso.issuer'))}
            {text('clientId', t('admin.sso.clientId'))}
            {text('clientSecret', t('admin.sso.clientSecret'))}
          </>
        ) : null}
        {step === 1 ? (
          <>
            {text('scopes', t('admin.sso.scopes'))}
            {flag('isEnabled', t('admin.sso.enabled'))}
            {flag('autoCreate', t('admin.sso.autoCreate'))}
            {flag('linkByVerifiedEmail', t('admin.sso.linkByEmail'))}
            {text('allowedDomains', t('admin.sso.domains'))}
            {text('allowedGroups', t('admin.sso.groups'))}
          </>
        ) : null}
        {step === 2 ? (
          <>
            {text('claimUsername', t('admin.sso.claimUsername'))}
            {text('claimDisplayName', t('admin.sso.claimDisplayName'))}
            {text('claimEmail', t('admin.sso.claimEmail'))}
            {optional('claimQuota', t('admin.sso.claimQuota'))}
            {optional('claimGroups', t('admin.sso.claimGroups'))}
            {optional('claimAdmin', t('admin.sso.claimAdmin'))}
            {text('adminValues', t('admin.sso.adminValues'))}
            {flag('syncGroups', t('admin.sso.syncGroups'))}
            {flag('providerHandlesSecondFactor', t('admin.sso.providerHandlesSecondFactor'))}
          </>
        ) : null}
      </Box>
    </Dialog>
  )
}
