import { useState } from 'react'
import { router } from '@inertiajs/react'
import Typography from '@mui/material/Typography'
import type { MeetAccess, RoomView } from '@/types/api'
import { meetApi } from '@/http/meet'
import { Button } from '@/ui/Button'
import { AudioTrack } from '@/ui/MediaTrack'
import { useLiveRoom, type DeviceKind } from '@/ui/hooks/useLiveRoom'
import type { MediaChoice } from '@/ui/hooks/useMediaPreview'
import { openMeetStream } from '@/http/meetStream'
import { useSubscription } from '@/ui/hooks/useSubscription'
import { AdmissionCards } from './AdmissionCards'
import { ChatPanel } from './ChatPanel'
import { ControlBar } from './ControlBar'
import { DeviceDialog } from './DeviceDialog'
import { PeoplePanel } from './PeoplePanel'
import { Stage } from './Stage'
import { useMeetT } from './messages'
import styles from './call.module.css'

type Props = { room: RoomView; access: MeetAccess; choice: MediaChoice; onChoice: (next: MediaChoice) => void; onLeft: () => void }

export function Call({ room, access, choice, onChoice, onLeft }: Props) {
  const t = useMeetT()
  const [attempt, setAttempt] = useState(0)
  return <Session key={attempt} room={room} access={access} choice={choice} onChoice={onChoice} onLeft={onLeft} onRetry={() => setAttempt(attempt + 1)} t={t} />
}

type SessionProps = Props & { onRetry: () => void; t: ReturnType<typeof useMeetT> }

function Session({ room, access, choice, onChoice, onLeft, onRetry, t }: SessionProps) {
  const [overlay, setOverlay] = useState<'people' | 'chat' | 'settings' | null>(null)
  const [seen, setSeen] = useState(0)
  const live = useLiveRoom(true, () => meetApi.token(room.code), choice)
  useSubscription((notify) => openMeetStream(room.code, notify), () => router.reload({ only: ['access', 'room'] }), live.status !== 'failed')
  const me = live.tiles.find((tile) => tile.isLocal)
  const change = (next: MediaChoice) => {
    const switches: [DeviceKind, string, string][] = [['audioinput', choice.micId, next.micId], ['videoinput', choice.camId, next.camId], ['audiooutput', choice.speakerId, next.speakerId]]
    switches.filter(([, before, after]) => before !== after && after !== '').forEach(([kind, , after]) => void live.controls?.useDevice(kind, after))
    onChoice(next)
  }
  const toggleChat = () => {
    setSeen(live.chat.length)
    setOverlay(overlay === 'chat' ? null : 'chat')
  }
  const leave = () => {
    void live.controls?.leave()
    onLeft()
  }
  return (
    <div className={styles.call} data-theme="dark">
      <div className={styles.stage}>
        <Stage tiles={live.tiles} t={t} />
        {overlay === 'chat' ? (
          <ChatPanel messages={live.chat} canSend={room.chat || room.host} host={room.host} chatOn={room.chat} onToggle={(chat) => router.put(`/meet/${room.code}/chat`, { chat }, { only: ['room'], preserveScroll: true, preserveState: true })} onSend={(text) => void live.controls?.sendChat(text)} onClose={toggleChat} />
        ) : null}
        {overlay === 'people' ? <PeoplePanel tiles={live.tiles} onClose={() => setOverlay(null)} /> : null}
      </div>
      {live.tiles.filter((tile) => !tile.isLocal && tile.audio).map((tile) => (tile.audio ? <AudioTrack key={tile.identity} track={tile.audio} /> : null))}
      {room.host ? <AdmissionCards code={room.code} requests={access.requests} /> : null}
      {live.status === 'connecting' || live.status === 'reconnecting' ? (
        <Typography className={styles.notice} role="status">
          {live.status === 'connecting' ? t('meet.status.connecting') : t('meet.status.reconnecting')}
        </Typography>
      ) : null}
      {live.status === 'failed' || live.status === 'ended' ? (
        <div className={styles.notice} role="alert">
          <Typography>{live.status === 'failed' ? t('meet.status.failed') : t('meet.ended.title')}</Typography>
          <Button variant="filled" onClick={onRetry}>
            {live.status === 'failed' ? t('meet.status.retry') : t('meet.ended.rejoin')}
          </Button>
          <Button variant="text" onClick={onLeft}>
            {t('meet.ended.home')}
          </Button>
        </div>
      ) : null}
      <ControlBar room={room} me={me} controls={live.controls} chatOpen={overlay === 'chat'} unread={overlay === 'chat' ? 0 : live.chat.length - seen} onChat={toggleChat} peopleOpen={overlay === 'people'} onPeople={() => setOverlay(overlay === 'people' ? null : 'people')} onSettings={() => setOverlay('settings')} onLeave={leave} />
      <DeviceDialog open={overlay === 'settings'} choice={choice} onChange={change} onClose={() => setOverlay(null)} />
    </div>
  )
}
