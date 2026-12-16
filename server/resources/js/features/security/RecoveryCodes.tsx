import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { copyText } from '@/ui/hooks/clipboard'
import { printPage, saveText } from '@/ui/hooks/saveText'
import { notify } from '@/ui/hooks/snackbar'
import { CopyIcon, DownloadIcon } from 'lucide-react'

export function RecoveryCodes({ codes }: { codes: string[] }) {
  const t = useT()
  return (
    <Box>
      <Typography variant="body1" sx={{ mb: 2 }}>
        {t('twofactor.recovery.show')}
      </Typography>
      <Box
        component="ul"
        sx={{ listStyle: 'none', m: 0, mb: 2, p: 2, display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1, borderRadius: 2, backgroundColor: 'surfaceContainer', fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 16 }}
      >
        {codes.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </Box>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <Button variant="tonal" icon={CopyIcon} onClick={() => void copyText(codes.join('\n')).then(() => notify(t('admin.sso.copied')))}>
          {t('admin.sso.copy')}
        </Button>
        <Button variant="outlined" icon={DownloadIcon} onClick={() => saveText('recovery-codes.txt', codes.join('\n'))}>
          {t('twofactor.recovery.download')}
        </Button>
        <Button variant="outlined" onClick={printPage}>
          {t('twofactor.recovery.print')}
        </Button>
      </Box>
    </Box>
  )
}
