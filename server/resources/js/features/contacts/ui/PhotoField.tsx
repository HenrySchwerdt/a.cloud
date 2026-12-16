import { useRef, useState } from 'react'
import { notifyError } from '@/ui/hooks/snackbar'
import { FilePicker } from '@/ui/FilePicker'
import { IconButton } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Menu } from '@/ui/Menu'
import { useContactsT } from '../messages'
import { isPhotoFile, pickPhoto, type Picked } from '../model/cropImage'
import { ContactAvatar } from './ContactAvatar'
import { CropDialog } from './CropDialog'
import { CameraIcon, FileUpIcon, Trash2Icon } from 'lucide-react'

type Props = { name: string; existing: { book: string; uid: string; etag: string } | null; photo: string | null | undefined; onChange: (photo: string | null) => void }

export function PhotoField({ name, existing, photo, onChange }: Props) {
  const t = useContactsT()
  const input = useRef<HTMLInputElement>(null)
  const [picked, setPicked] = useState<Picked | null>(null)
  const shown = photo === undefined ? existing : null
  const has = photo === undefined ? existing !== null : photo !== null
  const choose = async (files: FileList) => {
    const file = files[0]
    if (!file) return
    if (!isPhotoFile(file)) {
      notifyError(t('con.photo.type'))
      return
    }
    try {
      setPicked(await pickPhoto(file))
    } catch {
      notifyError(t('con.photo.failed'))
    }
  }
  return (
    <div className="relative size-16 shrink-0">
      <ContactAvatar name={name} size={64} photo={shown} src={typeof photo === 'string' ? photo : null} />
      <div className="absolute -right-1 -bottom-1 rounded-md border border-border bg-background">
        <Menu
          align="end"
          trigger={<IconButton small icon={CameraIcon} label={t('con.photo.change')} />}
          entries={[
            { id: 'upload', label: has ? t('con.photo.replace') : t('con.photo.add'), icon: <Icon icon={FileUpIcon} size={16} />, onSelect: () => input.current?.click() },
            ...(has ? [{ id: 'remove', label: t('con.photo.remove'), icon: <Icon icon={Trash2Icon} size={16} />, onSelect: () => onChange(null) }] : []),
          ]}
        />
      </div>
      <FilePicker ref={input} onFiles={(files) => void choose(files)} />
      <CropDialog picked={picked} onCancel={() => setPicked(null)} onDone={(url) => { setPicked(null); onChange(url) }} />
    </div>
  )
}
