import MuiAvatar from '@mui/material/Avatar'
import { avatarColor, initialsOf, photoUrl } from '../model/display'

type Props = {
  name: string
  seed: string
  size?: number
  photo?: { book: string; uid: string; etag: string } | null
  src?: string | null
}

export function ContactAvatar({ name, seed, size = 40, photo, src }: Props) {
  const url = src ?? (photo ? photoUrl(photo.book, photo.uid, photo.etag) : undefined)
  return (
    <MuiAvatar
      src={url}
      alt=""
      aria-hidden="true"
      slotProps={{ img: { loading: 'lazy', decoding: 'async' } }}
      sx={{ width: size, height: size, flex: 'none', fontSize: Math.round(size * 0.42), fontWeight: 400, bgcolor: avatarColor(seed), color: '#fff' }}
    >
      {initialsOf(name)}
    </MuiAvatar>
  )
}
