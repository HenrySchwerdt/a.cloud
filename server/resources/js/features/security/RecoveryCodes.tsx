import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { copyText } from '@/ui/hooks/clipboard'
import { printPage, saveText } from '@/ui/hooks/saveText'
import { notify } from '@/ui/hooks/snackbar'
import { CopyIcon, DownloadIcon } from 'lucide-react'

export function RecoveryCodes({ codes }: { codes: string[] }) {
  const t = useT()
  return (
    <div className="grid gap-3">
      <p className="text-base">{t('twofactor.recovery.show')}</p>
      <ul className="m-0 grid list-none grid-cols-2 gap-2 rounded-md border border-border bg-sidebar p-3 font-mono text-md">
        {codes.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button variant="tonal" icon={CopyIcon} onClick={() => void copyText(codes.join('\n')).then(() => notify(t('common.copied')))}>
          {t('common.copy')}
        </Button>
        <Button variant="outlined" icon={DownloadIcon} onClick={() => saveText('recovery-codes.txt', codes.join('\n'))}>
          {t('twofactor.recovery.download')}
        </Button>
        <Button variant="outlined" onClick={printPage}>
          {t('twofactor.recovery.print')}
        </Button>
      </div>
    </div>
  )
}
