import Typography from '@mui/material/Typography'
import type { MeetAccess, RoomView } from '@/types/api'
import { Avatar } from '@/ui/Avatar'
import { Button } from '@/ui/Button'
import { StreamVideo } from '@/ui/MediaTrack'
import { RoundButton } from '@/ui/kit'
import { useMediaPreview, type MediaChoice } from '@/ui/hooks/useMediaPreview'
import { DevicePickers } from './DevicePickers'
import { useMeetT } from './messages'
import styles from './meet.module.css'
import { MicIcon, MicOffIcon, VideoIcon, VideoOffIcon } from 'lucide-react'

type Props = { room: RoomView; access: MeetAccess; choice: MediaChoice; onChange: (next: MediaChoice) => void; onJoin: () => void }

export function PreJoin({ room, access, choice, onChange, onJoin }: Props) {
  const t = useMeetT()
  const preview = useMediaPreview(choice, { microphone: t('meet.devices.microphoneN'), camera: t('meet.devices.cameraN'), speaker: t('meet.devices.speakerN') })
  const note = preview.problem === 'denied' ? t('meet.prejoin.denied') : preview.problem === 'unavailable' ? t('meet.prejoin.unavailable') : null
  const showVideo = choice.camOn && preview.stream !== null && preview.stream.getVideoTracks().length > 0
  return (
    <main className={styles.prejoin}>
      <section>
        <div className={styles.preview}>
          {showVideo && preview.stream ? <StreamVideo stream={preview.stream} mirror label={t('meet.you')} /> : <Avatar name={access.name} size={96} />}
          {!showVideo ? <Typography className={styles.previewNote} variant="body2">{note ?? t('meet.prejoin.cameraOff')}</Typography> : null}
          <div className={styles.previewOverlay}>
            <RoundButton icon={choice.micOn ? MicIcon : MicOffIcon} tone={choice.micOn ? 'neutral' : 'alert'} label={choice.micOn ? t('meet.mic.on') : t('meet.mic.off')} pressed={choice.micOn} onClick={() => onChange({ ...choice, micOn: !choice.micOn })} />
            <RoundButton icon={choice.camOn ? VideoIcon : VideoOffIcon} tone={choice.camOn ? 'neutral' : 'alert'} label={choice.camOn ? t('meet.camera.on') : t('meet.camera.off')} pressed={choice.camOn} onClick={() => onChange({ ...choice, camOn: !choice.camOn })} />
          </div>
        </div>
        <DevicePickers devices={preview.devices} choice={choice} onChange={onChange} />
      </section>
      <section className={styles.sideColumn}>
        <Typography variant="h4" component="h1">
          {room.title || t('meet.prejoin.ready')}
        </Typography>
        <Typography color="text.secondary">{t('meet.prejoin.joiningAs', { name: access.name })}</Typography>
        <div>
          <Button variant="filled" icon={VideoIcon} onClick={onJoin}>
            {t('meet.prejoin.joinNow')}
          </Button>
        </div>
      </section>
    </main>
  )
}
