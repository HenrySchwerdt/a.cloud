import type { MeetAccess, RoomView } from '@/types/api'
import { PageTitle } from '@/ui/AppHeader'
import { Avatar } from '@/ui/Avatar'
import { Button } from '@/ui/Button'
import { StreamVideo } from '@/ui/MediaTrack'
import { RoundButton } from '@/ui/kit'
import { useMediaPreview, type MediaChoice } from '@/ui/hooks/useMediaPreview'
import { DevicePickers } from './DevicePickers'
import { useMeetT } from './messages'
import { MicIcon, MicOffIcon, VideoIcon, VideoOffIcon } from 'lucide-react'

type Props = { room: RoomView; access: MeetAccess; choice: MediaChoice; onChange: (next: MediaChoice) => void; onJoin: () => void }

export function PreJoin({ room, access, choice, onChange, onJoin }: Props) {
  const t = useMeetT()
  const preview = useMediaPreview(choice, { microphone: t('meet.devices.microphoneN'), camera: t('meet.devices.cameraN'), speaker: t('meet.devices.speakerN') })
  const note = preview.problem === 'denied' ? t('meet.prejoin.denied') : preview.problem === 'unavailable' ? t('meet.prejoin.unavailable') : null
  const showVideo = choice.camOn && preview.stream !== null && preview.stream.getVideoTracks().length > 0
  return (
    <div className="min-h-dvh bg-background text-foreground">
    <main className="mx-auto grid min-h-dvh max-w-280 items-center gap-6 px-6 py-5 max-md:gap-4 max-md:p-3 md:grid-cols-5">
      <section className="md:col-span-3">
        <div className="relative grid aspect-video place-items-center overflow-hidden rounded-md bg-muted">
          {showVideo && preview.stream ? <StreamVideo stream={preview.stream} mirror label={t('meet.you')} /> : <Avatar name={access.name} size={96} />}
          {!showVideo ? <p className="max-w-5/6 text-center text-sm text-muted-foreground">{note ?? t('meet.prejoin.cameraOff')}</p> : null}
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-3">
            <RoundButton icon={choice.micOn ? MicIcon : MicOffIcon} tone={choice.micOn ? 'neutral' : 'alert'} label={choice.micOn ? t('meet.mic.on') : t('meet.mic.off')} pressed={choice.micOn} onClick={() => onChange({ ...choice, micOn: !choice.micOn })} />
            <RoundButton icon={choice.camOn ? VideoIcon : VideoOffIcon} tone={choice.camOn ? 'neutral' : 'alert'} label={choice.camOn ? t('meet.camera.on') : t('meet.camera.off')} pressed={choice.camOn} onClick={() => onChange({ ...choice, camOn: !choice.camOn })} />
          </div>
        </div>
        <DevicePickers devices={preview.devices} choice={choice} onChange={onChange} />
      </section>
      <section className="flex flex-col gap-4 md:col-span-2">
        <PageTitle>{room.title || t('meet.prejoin.ready')}</PageTitle>
        <p className="text-sm text-muted-foreground">{t('meet.prejoin.joiningAs', { name: access.name })}</p>
        <div>
          <Button variant="filled" icon={VideoIcon} onClick={onJoin}>
            {t('meet.prejoin.joinNow')}
          </Button>
        </div>
      </section>
    </main>
    </div>
  )
}
