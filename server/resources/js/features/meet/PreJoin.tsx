import type { MeetAccess, RoomView } from '@/types/api'
import { PageTitle } from '@/ui/AppHeader'
import { Avatar } from '@/ui/Avatar'
import { Button } from '@/ui/Button'
import { StreamVideo } from '@/ui/MediaTrack'
import { RoundButton } from '@/ui/kit'
import { copyLink } from '@/ui/hooks/clipboard'
import { notify } from '@/ui/hooks/snackbar'
import { useMediaPreview, type MediaChoice } from '@/ui/hooks/useMediaPreview'
import { DevicePickers } from './DevicePickers'
import { useMeetT } from './messages'
import { CopyIcon, MicIcon, MicOffIcon, VideoIcon, VideoOffIcon } from 'lucide-react'

type Props = { room: RoomView; access: MeetAccess; choice: MediaChoice; onChange: (next: MediaChoice) => void; onJoin: () => void }

export function PreJoin({ room, access, choice, onChange, onJoin }: Props) {
  const t = useMeetT()
  const preview = useMediaPreview(choice, { microphone: t('meet.devices.microphoneN'), camera: t('meet.devices.cameraN'), speaker: t('meet.devices.speakerN') })
  const note = preview.problem === 'denied' ? t('meet.prejoin.denied') : preview.problem === 'unavailable' ? t('meet.prejoin.unavailable') : null
  const showVideo = choice.camOn && preview.stream !== null && preview.stream.getVideoTracks().length > 0
  const copy = async () => {
    if (await copyLink(room.link)) notify(t('meet.linkCopied'))
  }
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <main className="mx-auto grid min-h-dvh max-w-280 items-center gap-8 px-6 py-6 max-md:gap-4 max-md:p-3 md:grid-cols-5">
        <section className="md:col-span-3">
          <div className="relative grid aspect-video place-items-center overflow-hidden rounded-lg bg-sidebar shadow-md ring-1 ring-border" data-theme="dark">
            {showVideo && preview.stream ? (
              <StreamVideo stream={preview.stream} mirror label={t('meet.you')} />
            ) : (
              <div className="flex flex-col items-center gap-3">
                <Avatar name={access.name} size={96} />
                <p className="max-w-5/6 text-center text-sm text-muted-foreground">{note ?? t('meet.prejoin.cameraOff')}</p>
              </div>
            )}
            <div className="absolute bottom-3.5 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-popover/85 px-2.5 py-1.5 shadow-md ring-1 ring-border backdrop-blur-sm">
              <RoundButton icon={choice.micOn ? MicIcon : MicOffIcon} tone={choice.micOn ? 'neutral' : 'alert'} label={choice.micOn ? t('meet.mic.on') : t('meet.mic.off')} pressed={choice.micOn} onClick={() => onChange({ ...choice, micOn: !choice.micOn })} />
              <RoundButton icon={choice.camOn ? VideoIcon : VideoOffIcon} tone={choice.camOn ? 'neutral' : 'alert'} label={choice.camOn ? t('meet.camera.on') : t('meet.camera.off')} pressed={choice.camOn} onClick={() => onChange({ ...choice, camOn: !choice.camOn })} />
            </div>
          </div>
          <DevicePickers devices={preview.devices} choice={choice} onChange={onChange} />
        </section>
        <section className="flex flex-col gap-4 md:col-span-2">
          <PageTitle>{room.title || t('meet.prejoin.ready')}</PageTitle>
          <p className="text-sm text-muted-foreground">{t('meet.prejoin.joiningAs', { name: access.name })}</p>
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <Button variant="filled" icon={VideoIcon} onClick={onJoin}>
              {t('meet.prejoin.joinNow')}
            </Button>
            {room.link ? (
              <Button variant="outlined" icon={CopyIcon} onClick={() => void copy()}>
                {t('meet.copyLink')}
              </Button>
            ) : null}
          </div>
        </section>
      </main>
    </div>
  )
}
