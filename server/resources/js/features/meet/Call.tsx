import { useReducer, useState } from 'react'
import { useKeyMap } from '@/ui/hooks/useHotkeys'
import { router } from '@inertiajs/react'
import type { MeetAccess, RoomView } from '@/types/api'
import { meetApi } from '@/http/meet'
import { LoaderCircleIcon, PhoneOffIcon, TriangleAlertIcon } from 'lucide-react'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { AudioTrack } from '@/ui/MediaTrack'
import { useLiveRoom, type DeviceKind } from '@/ui/hooks/useLiveRoom'
import type { MediaChoice } from '@/ui/hooks/useMediaPreview'
import { openMeetStream } from '@/http/meetStream'
import { useSubscription } from '@/ui/hooks/useSubscription'
import { AdmissionCards } from './AdmissionCards'
import { CallTopBar } from './CallTopBar'
import { ChatPanel } from './ChatPanel'
import { ControlBar } from './ControlBar'
import { DeviceDialog } from './DeviceDialog'
import { PeoplePanel } from './PeoplePanel'
import { CALL_START, callReducer, type Overlay } from './callState'
import { nextLayout, type StageLayout } from './layout'
import { Stage } from './Stage'
import { useMeetT } from './messages'

const NOTICE = 'absolute inset-0 z-10 grid place-content-center place-items-center gap-3 bg-background text-center'

type Props = { room: RoomView; access: MeetAccess; choice: MediaChoice; onChoice: (next: MediaChoice) => void; onLeft: () => void }

export function Call({ room, access, choice, onChoice, onLeft }: Props) {
  const t = useMeetT()
  const [attempt, setAttempt] = useState(0)
  return <Session key={attempt} room={room} access={access} choice={choice} onChoice={onChoice} onLeft={onLeft} onRetry={() => setAttempt(attempt + 1)} t={t} />
}

type SessionProps = Props & { onRetry: () => void; t: ReturnType<typeof useMeetT> }

function Session({ room, access, choice, onChoice, onLeft, onRetry, t }: SessionProps) {
  const [{ overlay, seen, layout, pinnedId }, dispatch] = useReducer(callReducer, CALL_START)
  const setOverlay = (next: Overlay) => dispatch({ type: 'overlay', overlay: next })
  const setLayout = (next: StageLayout) => dispatch({ type: 'layout', layout: next })
  const pin = (identity: string) => dispatch({ type: 'pin', identity })
  const live = useLiveRoom(true, () => meetApi.token(room.code), choice)
  useSubscription((notify) => openMeetStream(room.code, notify), () => router.reload({ only: ['access', 'room'] }), live.status !== 'failed')
  const me = live.tiles.find((tile) => tile.isLocal)
  const change = (next: MediaChoice) => {
    const switches: [DeviceKind, string, string][] = [['audioinput', choice.micId, next.micId], ['videoinput', choice.camId, next.camId], ['audiooutput', choice.speakerId, next.speakerId]]
    switches.filter(([, before, after]) => before !== after && after !== '').forEach(([kind, , after]) => void live.controls?.useDevice(kind, after))
    onChoice(next)
  }
  const toggleChat = () => {
    dispatch({ type: 'seen', seen: live.chat.length })
    setOverlay(overlay === 'chat' ? null : 'chat')
  }
  const run = (action: Promise<void> | undefined) => void action?.catch(() => undefined)
  useKeyMap({
    m: () => run(live.controls?.setMic(!(me?.micOn ?? false))),
    v: () => run(live.controls?.setCamera(!(me?.camOn ?? false))),
    s: () => run(live.controls?.setScreen(me?.screen == null)),
    h: () => run(live.controls?.setHand(!(me?.handRaised ?? false))),
    l: () => setLayout(nextLayout(layout)),
    c: () => toggleChat(),
    p: () => setOverlay(overlay === 'people' ? null : 'people'),
    Escape: () => setOverlay(null),
  }, live.status === 'connected')
  const leave = () => {
    void live.controls?.leave()
    onLeft()
  }
  return (
    <div className="fixed inset-0 flex flex-col bg-background text-foreground" data-theme="dark">
      <CallTopBar room={room} connectedAt={live.connectedAt} peopleCount={live.tiles.length} layout={layout} onLayout={() => setLayout(nextLayout(layout))} onPeople={() => setOverlay(overlay === 'people' ? null : 'people')} />
      <div className="flex min-h-0 flex-1 gap-3 px-4 py-2 max-sm:px-2">
        <Stage tiles={live.tiles} t={t} layout={layout} pinnedId={pinnedId} onPin={pin} reactions={live.reactions} />
        {overlay === 'chat' ? (
          <ChatPanel messages={live.chat} canSend={room.chat || room.host} host={room.host} chatOn={room.chat} onToggle={(chat) => router.put(`/meet/${room.code}/chat`, { chat }, { only: ['room'], preserveScroll: true, preserveState: true })} onSend={(text) => void live.controls?.sendChat(text)} onClose={toggleChat} />
        ) : null}
        {overlay === 'people' ? <PeoplePanel tiles={live.tiles} pinnedId={pinnedId} onPin={pin} onClose={() => setOverlay(null)} /> : null}
      </div>
      {live.tiles.filter((tile) => !tile.isLocal && tile.audio).map((tile) => (tile.audio ? <AudioTrack key={tile.identity} track={tile.audio} /> : null))}
      {room.host ? <AdmissionCards code={room.code} requests={access.requests} /> : null}
      {live.status === 'connecting' || live.status === 'reconnecting' ? (
        <div className={NOTICE} role="status">
          <Icon icon={LoaderCircleIcon} size={24} className="animate-spin text-muted-foreground" />
          <p className="text-base font-medium">{live.status === 'connecting' ? t('meet.status.connecting') : t('meet.status.reconnecting')}</p>
          <p className="text-sm text-muted-foreground">{room.title || room.code}</p>
        </div>
      ) : null}
      {live.status === 'failed' || live.status === 'ended' ? (
        <div className={NOTICE} role="alert">
          <Icon icon={live.status === 'failed' ? TriangleAlertIcon : PhoneOffIcon} size={24} className="text-muted-foreground" />
          <p className="text-base font-medium">{live.status === 'failed' ? t('meet.status.failedTitle') : t('meet.ended.title')}</p>
          {live.status === 'failed' ? <p className="max-w-80 text-sm text-muted-foreground">{t('meet.status.failed')}</p> : null}
          <Button variant="filled" onClick={onRetry}>
            {live.status === 'failed' ? t('meet.status.retry') : t('meet.ended.rejoin')}
          </Button>
          <Button variant="text" onClick={onLeft}>
            {t('meet.ended.home')}
          </Button>
        </div>
      ) : null}
      <ControlBar me={me} controls={live.controls} peopleCount={live.tiles.length} layout={layout} onLayout={() => setLayout(nextLayout(layout))} chatOpen={overlay === 'chat'} unread={overlay === 'chat' ? 0 : live.chat.length - seen} onChat={toggleChat} peopleOpen={overlay === 'people'} onPeople={() => setOverlay(overlay === 'people' ? null : 'people')} onSettings={() => setOverlay('settings')} onLeave={leave} />
      <DeviceDialog open={overlay === 'settings'} choice={choice} onChange={change} onClose={() => setOverlay(null)} />
    </div>
  )
}
