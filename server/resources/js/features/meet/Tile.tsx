import { Avatar } from '@/ui/Avatar'
import { Icon } from '@/ui/Icon'
import { VideoTrack } from '@/ui/MediaTrack'
import type { LiveTile } from '@/ui/hooks/liveSnapshot'
import { cn } from '@/ui/shadcn/utils'
import { useMeetT } from './messages'
import { HandIcon, MicOffIcon } from 'lucide-react'

export const LABEL = 'absolute bottom-2 left-2 flex max-w-5/6 items-center gap-1 rounded-sm bg-popover/80 px-2 py-0.5 text-sm text-popover-foreground'

export function Tile({ tile, className }: { tile: LiveTile; className?: string }) {
  const t = useMeetT()
  const name = tile.isLocal ? t('meet.youName', { name: tile.name }) : tile.name
  return (
    <div className={cn('relative grid min-h-0 min-w-0 place-items-center overflow-hidden rounded-md bg-muted outline-3 -outline-offset-3 outline-transparent transition-colors data-[speaking=true]:outline-primary', className)} data-speaking={tile.speaking && tile.micOn}>
      {tile.camOn && tile.camera ? <VideoTrack track={tile.camera} mirror={tile.isLocal} label={name} /> : <Avatar name={tile.name} id={tile.identity.length} size={96} />}
      {tile.handRaised ? (
        <span className="absolute top-2 left-2 grid size-8 place-items-center rounded-md bg-primary text-primary-foreground" role="img" aria-label={t('meet.handRaised')}>
          <Icon icon={HandIcon} size={20} />
        </span>
      ) : null}
      <span className={LABEL}>
        {tile.micOn ? null : <Icon icon={MicOffIcon} size={16} />}
        <span className="truncate">{name}</span>
      </span>
    </div>
  )
}
