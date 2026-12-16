import { useRef, useState } from 'react'
import Box from '@mui/material/Box'
import { notifyError } from '@/ui/hooks/snackbar'
import { FilePicker } from '@/ui/FilePicker'
import { Menu } from '@/ui/Menu'
import { Pressable } from '@/ui/kit'
import { useContactsT } from '../messages'
import { isPhotoFile, pickPhoto, type Picked } from '../model/cropImage'
import { ContactAvatar } from './ContactAvatar'
import { ContactsIcon } from './ContactsIcon'
import { CropDialog } from './CropDialog'

type Props = { name: string; seed: string; existing: { book: string; uid: string; etag: string } | null; photo: string | null | undefined; onChange: (photo: string | null) => void }

export function PhotoField({ name, seed, existing, photo, onChange }: Props) {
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
    <Box sx={{ position: 'relative', width: 112, height: 112, flex: 'none' }}>
      <ContactAvatar name={name} seed={seed} size={112} photo={shown} src={typeof photo === 'string' ? photo : null} />
      <Menu
        align="end"
        trigger={
          <Pressable aria-label={t('con.photo.change')} sx={{ position: 'absolute', right: -4, bottom: -4, width: 40, height: 40, borderRadius: '50%', bgcolor: 'background.paper', color: 'text.primary', boxShadow: 2, border: 1, borderColor: 'divider', '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' } }}>
            <ContactsIcon name="photo_camera" size={22} />
          </Pressable>
        }
        entries={[
          { id: 'upload', label: has ? t('con.photo.replace') : t('con.photo.add'), icon: <ContactsIcon name="upload_file" size={20} />, onSelect: () => input.current?.click() },
          ...(has ? [{ id: 'remove', label: t('con.photo.remove'), icon: <ContactsIcon name="delete" size={20} />, onSelect: () => onChange(null) }] : []),
        ]}
      />
      <FilePicker ref={input} onFiles={(files) => void choose(files)} />
      <CropDialog picked={picked} onCancel={() => setPicked(null)} onDone={(url) => { setPicked(null); onChange(url) }} />
    </Box>
  )
}
