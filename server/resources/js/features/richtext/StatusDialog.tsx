import { useState } from 'react'
import Box from '@mui/material/Box'
import { useT, type MessageKey } from '@/i18n'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { TextField } from '@/ui/Fields'
import { Select } from '@/ui/kit'
import { STATUS_COLORS, type StatusColor } from './context'
import styles from './richtext.module.css'

const COLOR_LABEL: Record<StatusColor, MessageKey> = { grey: 'rt.color.grey', blue: 'rt.color.blue', green: 'rt.color.green', yellow: 'rt.color.yellow', red: 'rt.color.red', purple: 'rt.color.purple' }

type Props = { onApply: (text: string, color: StatusColor) => void; onClose: () => void }

export function StatusDialog({ onApply, onClose }: Props) {
  const t = useT()
  const [text, setText] = useState('')
  const [color, setColor] = useState<StatusColor>('blue')
  const options = STATUS_COLORS.map((value) => ({ value, label: t(COLOR_LABEL[value]) }))
  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={t('rt.status.title')}
      width={420}
      actions={
        <>
          <Button variant="text" onClick={onClose}>
            {t('rt.cancel')}
          </Button>
          <Button variant="filled" disabled={text.trim().length === 0} onClick={() => onApply(text.trim(), color)}>
            {t('rt.insert')}
          </Button>
        </>
      }
    >
      <Box sx={{ display: 'grid', gap: 2, pt: 1 }}>
        <TextField label={t('rt.status.text')} value={text} autoFocus onChange={(event) => setText(event.target.value)} />
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Select label={t('rt.status.color')} value={color} options={options} onChange={setColor} width={140} />
          <span className={`${styles.status} ${styles[`status_${color}`] ?? ''}`}>{(text.trim() || t('rt.status.sample')).toUpperCase()}</span>
        </Box>
      </Box>
    </Dialog>
  )
}
