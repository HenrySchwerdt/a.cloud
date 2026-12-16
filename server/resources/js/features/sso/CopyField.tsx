import { useT } from '@/i18n'
import { TextField } from '@/ui/Fields'
import { IconButton } from '@/ui/Button'
import { copyText } from '@/ui/hooks/clipboard'
import { notify, notifyError } from '@/ui/hooks/snackbar'
import { CopyIcon } from 'lucide-react'

export function CopyField({ label, value }: { label: string; value: string }) {
  const t = useT()
  return (
    <TextField
      label={label}
      value={value}
      readOnly
      onChange={() => undefined}
      trailing={<IconButton icon={CopyIcon} label={t('admin.sso.copy')} onClick={() => copyText(value).then((ok) => (ok ? notify(t('admin.sso.copied')) : notifyError(t('error.generic'))))} />}
    />
  )
}
