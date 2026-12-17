import { HandIcon, LayoutGridIcon, UserRoundIcon, MicIcon, MicOffIcon, PhoneOffIcon, PresentationIcon, ScreenShareOffIcon, VideoIcon, VideoOffIcon } from 'lucide-react'
import type { LiveTile } from '@/ui/hooks/liveSnapshot'
import type { LiveControls } from '@/ui/hooks/useLiveRoom'
import { Button, IconButton } from '@/ui/Button'
import { notifyError } from '@/ui/hooks/snackbar'
import type { StageLayout } from '@/features/meet/light'
import type { ChatTranslator } from './messages'

type Props = { me: LiveTile | undefined; controls: LiveControls | null; t: ChatTranslator; layout: StageLayout; onLayout: () => void; onLeave: () => void }

export function CallBar({ me, controls, t, layout, onLayout, onLeave }: Props) {
  const micOn = me?.micOn ?? false
  const camOn = me?.camOn ?? false
  const sharing = me?.screen != null
  const hand = me?.handRaised ?? false
  const run = (action: Promise<void> | undefined) => {
    action?.catch(() => notifyError(t('chat.call.failed')))
  }
  return (
    <footer className="flex h-toolbar shrink-0 items-center justify-center gap-2 border-t border-border bg-background px-4 text-foreground">
      <IconButton icon={micOn ? MicIcon : MicOffIcon} label={micOn ? t('chat.call.mic.on') : t('chat.call.mic.off')} filled={!micOn} onClick={() => run(controls?.setMic(!micOn))} />
      <IconButton icon={camOn ? VideoIcon : VideoOffIcon} label={camOn ? t('chat.call.camera.on') : t('chat.call.camera.off')} filled={!camOn} onClick={() => run(controls?.setCamera(!camOn))} />
      <IconButton icon={sharing ? ScreenShareOffIcon : PresentationIcon} label={sharing ? t('chat.call.screen.on') : t('chat.call.screen.off')} filled={sharing} onClick={() => run(controls?.setScreen(!sharing))} />
      <IconButton icon={HandIcon} label={hand ? t('chat.call.hand.on') : t('chat.call.hand.off')} filled={hand} onClick={() => run(controls?.setHand(!hand))} />
      <IconButton icon={layout === 'grid' ? UserRoundIcon : LayoutGridIcon} label={layout === 'grid' ? t('chat.call.layout.speaker') : t('chat.call.layout.grid')} onClick={onLayout} />
      <Button variant="danger" icon={PhoneOffIcon} onClick={onLeave}>
        {t('chat.call.leave')}
      </Button>
    </footer>
  )
}
