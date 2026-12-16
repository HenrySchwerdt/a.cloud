import { useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { FilePicker } from '@/ui/FilePicker'
import { MAX_IMAGE_BYTES, pickImage, type PickedImage } from './imageFile'
import { FileUpIcon } from 'lucide-react'

type Props = { maxWidthPt: number; maxBytes?: number; onPick: (image: PickedImage) => void; onClose: () => void }

export function ImageDialog({ maxWidthPt, maxBytes = MAX_IMAGE_BYTES, onPick, onClose }: Props) {
  const t = useT()
  const input = useRef<HTMLInputElement>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const choose = async (files: FileList) => {
    const file = files[0]
    if (!file) return
    const result = await pickImage(file, maxWidthPt, maxBytes)
    if (result.ok) return onPick(result.image)
    setProblem(result.reason === 'type' ? t('office.image.type') : result.reason === 'size' ? t('office.image.tooLarge', { size: `${Math.round(maxBytes / 1048576)} MB` }) : t('office.error.load'))
  }
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())} title={t('office.image.title')} width={420}>
      <Box sx={{ display: 'grid', gap: 1.5, justifyItems: 'start' }}>
        <Button variant="tonal" icon={FileUpIcon} onClick={() => input.current?.click()}>
          {t('office.image.upload')}
        </Button>
        <FilePicker ref={input} onFiles={(files) => void choose(files)} />
        {problem ? (
          <Typography color="error" role="alert">
            {problem}
          </Typography>
        ) : null}
      </Box>
    </Dialog>
  )
}
