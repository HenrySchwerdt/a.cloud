import { useRef, useState } from 'react'
import { FileUpIcon, FolderOpenIcon } from 'lucide-react'
import { useT } from '@/i18n'
import { httpApi } from '@/http/client'
import { fetchBlob } from '@/http/blob'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { FileNodePicker, type PickableFile } from '@/ui/FileNodePicker'
import { FilePicker } from '@/ui/FilePicker'
import { IMAGE_TYPES, MAX_IMAGE_BYTES, pickImage, type PickedImage } from '../docs/dialogs/imageFile'

type Props = { onPick: (image: PickedImage) => void; onClose: () => void }

async function searchImages(query: string): Promise<PickableFile[]> {
  return (await httpApi.suggest(query)).entries.filter((entry) => !entry.isDir && IMAGE_TYPES.includes(entry.mime))
}

export function ImageInsert({ onPick, onClose }: Props) {
  const t = useT()
  const input = useRef<HTMLInputElement>(null)
  const [cloud, setCloud] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const take = async (file: File) => {
    const result = await pickImage(file, Number.MAX_SAFE_INTEGER, MAX_IMAGE_BYTES)
    if (result.ok) return onPick(result.image)
    setProblem(result.reason === 'type' ? t('office.image.type') : result.reason === 'size' ? t('office.image.tooLarge', { size: `${Math.round(MAX_IMAGE_BYTES / 1048576)} MB` }) : t('office.error.load'))
  }
  const fromCloud = async (entry: PickableFile) => {
    const blob = await fetchBlob(`/files/${entry.id}/content`)
    if (!blob) return setProblem(t('office.error.load'))
    await take(new File([blob], entry.name, { type: entry.mime }))
  }
  if (cloud) return <FileNodePicker title={t('slides.image.cloud')} placeholder={t('slides.image.search')} emptyText={t('slides.image.none')} search={searchImages} onPick={(entry) => void fromCloud(entry)} onClose={onClose} />
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())} title={t('office.image.title')} width={420}>
      <div className="grid justify-items-start gap-2">
        <Button variant="tonal" icon={FileUpIcon} onClick={() => input.current?.click()}>
          {t('office.image.upload')}
        </Button>
        <FilePicker ref={input} onFiles={(files) => { const file = files[0]; if (file) void take(file) }} />
        <Button variant="tonal" icon={FolderOpenIcon} onClick={() => setCloud(true)}>
          {t('slides.image.cloud')}
        </Button>
        {problem ? <p role="alert" className="text-sm text-destructive">{problem}</p> : null}
      </div>
    </Dialog>
  )
}
