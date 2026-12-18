import { HandIcon, LayoutGridIcon, UserRoundIcon, MicIcon, MicOffIcon, PhoneOffIcon, PresentationIcon, ScreenShareOffIcon, VideoIcon, VideoOffIcon } from 'lucide-react'
import type { LiveTile } from '@/ui/hooks/liveSnapshot'
import type { LiveControls } from '@/ui/hooks/useLiveRoom'
import { RoundButton } from '@/ui/kit'
import { notifyError } from '@/ui/hooks/snackbar'
import { ReactionButton, useMeetT, type StageLayout } from '@/features/meet/light'
import type { ChatTranslator } from './messages'

type Props = { me: LiveTile | undefined; controls: LiveControls | null; t: ChatTranslator; layout: StageLayout; onLayout: () => void; onLeave: () => void }

export function CallBar({ me, controls, t, layout, onLayout, onLeave }: Props) {
  const meet = useMeetT()
  const micOn = me?.micOn ?? false
  const camOn = me?.camOn ?? false
  const sharing = me?.screen != null
  const hand = me?.handRaised ?? false
  const run = (action: Promise<void> | undefined) => {
    action?.catch(() => notifyError(t('chat.call.failed')))
  }
  return (
    <footer className="flex shrink-0 items-center justify-center px-3 pt-1 pb-3 text-foreground">
      <div className="flex items-center gap-1.5 rounded-full bg-sidebar/95 px-2.5 py-1.5 shadow-lg ring-1 ring-border backdrop-blur-md">
        <RoundButton icon={micOn ? MicIcon : MicOffIcon} tone={micOn ? 'neutral' : 'alert'} label={micOn ? t('chat.call.mic.on') : t('chat.call.mic.off')} pressed={micOn} onClick={() => run(controls?.setMic(!micOn))} />
        <RoundButton icon={camOn ? VideoIcon : VideoOffIcon} tone={camOn ? 'neutral' : 'alert'} label={camOn ? t('chat.call.camera.on') : t('chat.call.camera.off')} pressed={camOn} onClick={() => run(controls?.setCamera(!camOn))} />
        <RoundButton icon={sharing ? ScreenShareOffIcon : PresentationIcon} tone={sharing ? 'active' : 'neutral'} label={sharing ? t('chat.call.screen.on') : t('chat.call.screen.off')} pressed={sharing} onClick={() => run(controls?.setScreen(!sharing))} />
        <ReactionButton label={meet('meet.reactions')} disabled={controls === null} onPick={(emoji) => run(controls?.sendReaction(emoji))} />
        <RoundButton icon={HandIcon} tone={hand ? 'active' : 'neutral'} label={hand ? t('chat.call.hand.on') : t('chat.call.hand.off')} pressed={hand} onClick={() => run(controls?.setHand(!hand))} />
        <RoundButton icon={layout === 'grid' ? UserRoundIcon : LayoutGridIcon} label={layout === 'grid' ? t('chat.call.layout.speaker') : t('chat.call.layout.grid')} onClick={onLayout} />
        <span aria-hidden className="mx-0.5 h-6 w-px bg-border" />
        <RoundButton icon={PhoneOffIcon} tone="danger" wide label={t('chat.call.leave')} onClick={onLeave} />
      </div>
    </footer>
  )
}
