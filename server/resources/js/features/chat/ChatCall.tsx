import { useState } from 'react'
import { UsersRoundIcon } from 'lucide-react'
import type { ChatCallJoin } from '@/types/api'
import { Stage, nextLayout, useMeetT, type StageLayout } from '@/features/meet/light'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { AudioTrack } from '@/ui/MediaTrack'
import { StatusChip } from '@/ui/kit'
import { useCallTimer } from '@/ui/hooks/useCallTimer'
import { useLiveRoom } from '@/ui/hooks/useLiveRoom'
import type { MediaChoice } from '@/ui/hooks/useMediaPreview'
import { CallBar } from './CallBar'
import type { ChatTranslator } from './messages'

type Props = { join: ChatCallJoin; video: boolean; t: ChatTranslator; onLeft: () => void }

export function ChatCall({ join, video, t, onLeft }: Props) {
  const [attempt, setAttempt] = useState(0)
  return <Session key={attempt} join={join} video={video} t={t} onLeft={onLeft} onRetry={() => setAttempt(attempt + 1)} />
}

function Session({ join, video, t, onLeft, onRetry }: Props & { onRetry: () => void }) {
  const meet = useMeetT()
  const [view, setView] = useState<{ layout: StageLayout; pinnedId: string | null }>({ layout: 'grid', pinnedId: null })
  const choice: MediaChoice = { micId: '', camId: '', speakerId: '', micOn: true, camOn: video }
  const live = useLiveRoom(true, async () => ({ url: join.url, token: join.token }), choice)
  const elapsed = useCallTimer(live.connectedAt)
  const me = live.tiles.find((tile) => tile.isLocal)
  const leave = () => {
    void live.controls?.leave()
    onLeft()
  }
  const togglePin = (identity: string) => {
    setView((current) => ({ ...current, pinnedId: current.pinnedId === identity ? null : identity }))
  }
  const status = live.status === 'connecting' ? t('chat.call.connecting') : live.status === 'reconnecting' ? t('chat.call.reconnecting') : null
  const over = live.status === 'failed' || live.status === 'ended'
  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-background text-foreground" data-theme="dark" aria-label={t('chat.call.video')}>
      <div className="flex h-10 shrink-0 items-center justify-between gap-2 px-3 pt-1">
        <StatusChip tone={live.connectedAt !== null ? 'success' : 'neutral'} label={live.connectedAt !== null ? elapsed : meet('meet.live')} />
        <span className="inline-flex items-center gap-1 rounded-full bg-sidebar px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
          <Icon icon={UsersRoundIcon} size={13} />
          {live.tiles.length}
        </span>
      </div>
      <div className="flex min-h-0 flex-1 gap-3 px-3 py-1.5">
        <Stage tiles={live.tiles} t={meet} layout={view.layout} pinnedId={view.pinnedId} onPin={togglePin} reactions={live.reactions} />
      </div>
      {live.tiles.filter((tile) => !tile.isLocal && tile.audio).map((tile) => (tile.audio ? <AudioTrack key={tile.identity} track={tile.audio} /> : null))}
      {status ? (
        <p role="status" className="px-4 pb-2 text-center text-sm text-muted-foreground">
          {status}
        </p>
      ) : null}
      {over ? (
        <div role="alert" className="flex items-center justify-center gap-2 pb-2 text-sm">
          <span>{live.status === 'failed' ? t('chat.call.failed') : t('chat.call.ended')}</span>
          <Button variant="filled" compact onClick={onRetry}>
            {t('chat.call.retry')}
          </Button>
          <Button variant="text" compact onClick={onLeft}>
            {t('chat.close')}
          </Button>
        </div>
      ) : null}
      <CallBar me={me} controls={live.controls} t={t} layout={view.layout} onLayout={() => setView((current) => ({ ...current, layout: nextLayout(current.layout) }))} onLeave={leave} />
    </div>
  )
}
