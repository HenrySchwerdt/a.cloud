import type { LiveControls } from '@/ui/hooks/useLiveRoom'
import type { LiveTile } from '@/ui/hooks/liveSnapshot'
import { RoundButton } from '@/ui/kit'
import { notify } from '@/ui/hooks/snackbar'
import type { StageLayout } from './layout'
import { useMeetT } from './messages'
import { ReactionButton } from './ReactionButton'
import {
  HandIcon,
  LayoutGridIcon,
  MessageSquareIcon,
  MicIcon,
  MicOffIcon,
  PhoneOffIcon,
  PresentationIcon,
  ScreenShareOffIcon,
  SettingsIcon,
  UserRoundIcon,
  UsersRoundIcon,
  VideoIcon,
  VideoOffIcon,
} from 'lucide-react'

type Props = {
  me: LiveTile | undefined
  controls: LiveControls | null
  peopleCount: number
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

export function ControlBar({ me, controls, peopleCount, peopleOpen, chatOpen, unread, layout, onLayout, onChat, onPeople, onSettings, onLeave }: Props) {
  const t = useMeetT()
  const micOn = me?.micOn ?? false
  const camOn = me?.camOn ?? false
  const sharing = me?.screen != null
  const hand = me?.handRaised ?? false
  const run = (action: Promise<void> | undefined) => {
    action?.catch(() => notify(t('meet.status.failed')))
  }
  return (
    <footer className="flex shrink-0 items-center justify-center px-4 pt-1 pb-4 max-sm:px-2 max-sm:pb-3">
      <div className="flex items-center gap-2 rounded-full bg-sidebar/95 px-3 py-2 shadow-lg ring-1 ring-border backdrop-blur-md max-sm:gap-1.5 max-sm:px-2">
        <RoundButton icon={micOn ? MicIcon : MicOffIcon} tone={micOn ? 'neutral' : 'alert'} label={micOn ? t('meet.mic.on') : t('meet.mic.off')} pressed={micOn} onClick={() => run(controls?.setMic(!micOn))} />
        <RoundButton icon={camOn ? VideoIcon : VideoOffIcon} tone={camOn ? 'neutral' : 'alert'} label={camOn ? t('meet.camera.on') : t('meet.camera.off')} pressed={camOn} onClick={() => run(controls?.setCamera(!camOn))} />
        <RoundButton icon={sharing ? ScreenShareOffIcon : PresentationIcon} tone={sharing ? 'active' : 'neutral'} label={sharing ? t('meet.screen.on') : t('meet.screen.off')} pressed={sharing} onClick={() => run(controls?.setScreen(!sharing))} />
        <ReactionButton label={t('meet.reactions')} disabled={controls === null} onPick={(emoji) => run(controls?.sendReaction(emoji))} />
        <RoundButton icon={HandIcon} tone={hand ? 'active' : 'neutral'} label={hand ? t('meet.hand.on') : t('meet.hand.off')} pressed={hand} onClick={() => run(controls?.setHand(!hand))} />
        <span aria-hidden className="mx-1 h-6 w-px bg-border max-sm:hidden" />
        <RoundButton icon={layout === 'grid' ? UserRoundIcon : LayoutGridIcon} label={layout === 'grid' ? t('meet.layout.speaker') : t('meet.layout.grid')} className="max-sm:hidden" onClick={onLayout} />
        <span className="relative inline-flex max-sm:hidden">
          <RoundButton icon={MessageSquareIcon} tone={chatOpen ? 'active' : 'neutral'} label={t('meet.chat')} pressed={chatOpen} onClick={onChat} />
          {unread > 0 ? (
            <span className="pointer-events-none absolute -top-1 -right-1 min-w-4 rounded-full bg-primary px-1 text-center text-xs font-medium text-primary-foreground tabular-nums">
              {unread > 99 ? '99+' : unread}
            </span>
          ) : null}
        </span>
        <span className="relative inline-flex max-sm:hidden">
          <RoundButton icon={UsersRoundIcon} tone={peopleOpen ? 'active' : 'neutral'} label={t('meet.people')} pressed={peopleOpen} onClick={onPeople} />
          {peopleCount > 1 ? (
            <span className="pointer-events-none absolute -top-1 -right-1 min-w-4 rounded-full bg-muted px-1 text-center text-xs font-medium text-foreground tabular-nums ring-1 ring-border">
              {peopleCount}
            </span>
          ) : null}
        </span>
        <RoundButton icon={SettingsIcon} label={t('meet.settings')} className="max-sm:hidden" onClick={onSettings} />
        <span aria-hidden className="mx-1 h-6 w-px bg-border max-sm:hidden" />
        <RoundButton icon={PhoneOffIcon} tone="danger" wide label={t('meet.leave')} onClick={onLeave} />
      </div>
    </footer>
  )
}
