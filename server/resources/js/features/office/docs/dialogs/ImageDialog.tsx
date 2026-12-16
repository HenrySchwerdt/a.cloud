import { useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import InputBase from '@mui/material/InputBase'
import Typography from '@mui/material/Typography'
import { useT } from '@/i18n'
import { Dialog } from '@/ui/Dialog'
import { MAX_IMAGE_BYTES, pickImage, type PickedImage } from './imageFile'

type Props = { maxWidthPt: number; maxBytes?: number; onPick: (image: PickedImage) => void; onClose: () => void }

export function ImageDialog({ maxWidthPt, maxBytes = MAX_IMAGE_BYTES, onPick, onClose }: Props) {
  const t = useT()
  const [problem, setProblem] = useState<string | null>(null)
  const choose = async (file: File | undefined) => {
    if (!file) return
    const result = await pickImage(file, maxWidthPt, maxBytes)
    if (result.ok) return onPick(result.image)
    setProblem(result.reason === 'type' ? t('office.image.type') : result.reason === 'size' ? t('office.image.tooLarge', { size: `${Math.round(maxBytes / 1048576)} MB` }) : t('office.error.load'))
  }
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())} title={t('office.image.title')} width={420}>
      <Box sx={{ display: 'grid', gap: 1.5, justifyItems: 'start' }}>
        <Button component="label" variant="outlined">
          {t('office.image.upload')}
          <InputBase type="file" slotProps={{ input: { accept: 'image/png,image/jpeg,image/gif,image/webp' } }} sx={{ display: 'none' }} onChange={(event) => void choose((event.target instanceof HTMLInputElement ? event.target.files?.[0] : undefined) ?? undefined)} />
        </Button>
        {problem ? (
          <Typography color="error" role="alert">
            {problem}
          </Typography>
        ) : null}
      </Box>
    </Dialog>
  )
}
