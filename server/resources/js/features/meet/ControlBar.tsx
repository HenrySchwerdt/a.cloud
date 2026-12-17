import type { LiveControls } from '@/ui/hooks/useLiveRoom'
import type { LiveTile } from '@/ui/hooks/liveSnapshot'
import { IconButton } from '@/ui/Button'
import { RoundButton } from '@/ui/kit'
import { notify } from '@/ui/hooks/snackbar'
import { copyLink } from '@/ui/hooks/clipboard'
import type { RoomView } from '@/types/api'
import type { StageLayout } from './layout'
import { useMeetT } from './messages'
import { CopyIcon, HandIcon, LayoutGridIcon, UserRoundIcon, MessageSquareIcon, MicIcon, MicOffIcon, PhoneOffIcon, PresentationIcon, ScreenShareOffIcon, SettingsIcon, UsersRoundIcon, VideoIcon, VideoOffIcon } from 'lucide-react'

type Props = {
  room: RoomView
  me: LiveTile | undefined
  controls: LiveControls | null
  peopleOpen: boolean
  chatOpen: boolean
  unread: number
  layout: StageLayout
  onLayout: () => void
  onChat: () => void
  onPeople: () => void
  onSettings: () => void
  onLeave: () => void
}

export function ControlBar({ room, me, controls, peopleOpen, chatOpen, unread, layout, onLayout, onChat, onPeople, onSettings, onLeave }: Props) {
  const t = useMeetT()
  const micOn = me?.micOn ?? false
  const camOn = me?.camOn ?? false
  const sharing = me?.screen != null
  const hand = me?.handRaised ?? false
  const run = (action: Promise<void> | undefined) => {
    action?.catch(() => notify(t('meet.status.failed')))
  }
  const copy = async () => {
    if (await copyLink(room.link)) notify(t('meet.linkCopied'))
  }
  return (
    <footer className="flex min-h-20 items-center justify-between gap-3 px-4 max-sm:justify-center max-sm:px-3">
      <div className="flex min-w-0 flex-1 items-center gap-1 max-sm:hidden">
        <span className="truncate text-base">{room.title || room.code}</span>
        <IconButton icon={CopyIcon} label={t('meet.copyLink')} onClick={() => void copy()} />
      </div>
      <div className="flex items-center gap-2">
        <RoundButton icon={micOn ? MicIcon : MicOffIcon} tone={micOn ? 'neutral' : 'alert'} label={micOn ? t('meet.mic.on') : t('meet.mic.off')} pressed={micOn} onClick={() => run(controls?.setMic(!micOn))} />
        <RoundButton icon={camOn ? VideoIcon : VideoOffIcon} tone={camOn ? 'neutral' : 'alert'} label={camOn ? t('meet.camera.on') : t('meet.camera.off')} pressed={camOn} onClick={() => run(controls?.setCamera(!camOn))} />
        <RoundButton icon={sharing ? ScreenShareOffIcon : PresentationIcon} tone={sharing ? 'active' : 'neutral'} label={sharing ? t('meet.screen.on') : t('meet.screen.off')} pressed={sharing} onClick={() => run(controls?.setScreen(!sharing))} />
        <RoundButton icon={layout === 'grid' ? UserRoundIcon : LayoutGridIcon} label={layout === 'grid' ? t('meet.layout.speaker') : t('meet.layout.grid')} onClick={onLayout} />
        <RoundButton icon={HandIcon} tone={hand ? 'active' : 'neutral'} label={hand ? t('meet.hand.on') : t('meet.hand.off')} pressed={hand} onClick={() => run(controls?.setHand(!hand))} />
        <RoundButton icon={PhoneOffIcon} tone="danger" wide label={t('meet.leave')} onClick={onLeave} />
      </div>
      <div className="flex flex-1 justify-end gap-1 max-sm:hidden">
        <span className="relative inline-flex">
          <RoundButton icon={MessageSquareIcon} tone={chatOpen ? 'active' : 'neutral'} label={t('meet.chat')} pressed={chatOpen} onClick={onChat} />
          {unread > 0 ? <span className="pointer-events-none absolute -top-1 -right-1 min-w-4 rounded-sm bg-primary px-1 text-center text-xs text-primary-foreground">{unread > 99 ? '99+' : unread}</span> : null}
        </span>
        <RoundButton icon={UsersRoundIcon} tone={peopleOpen ? 'active' : 'neutral'} label={t('meet.people')} pressed={peopleOpen} onClick={onPeople} />
        <RoundButton icon={SettingsIcon} label={t('meet.settings')} onClick={onSettings} />
      </div>
    </footer>
  )
}
