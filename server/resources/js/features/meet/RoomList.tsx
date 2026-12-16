import { Link, router } from '@inertiajs/react'
import type { RoomView } from '@/types/api'
import { useFormat } from '@/i18n'
import { IconButton } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { copyLink } from '@/ui/hooks/clipboard'
import { notify } from '@/ui/hooks/snackbar'
import { useMeetT } from './messages'
import { CopyIcon, ExternalLinkIcon, VideoIcon } from 'lucide-react'

export function RoomList({ rooms }: { rooms: RoomView[] }) {
  const t = useMeetT()
  const format = useFormat()
  const copy = async (room: RoomView) => {
    if (await copyLink(room.link)) notify(t('meet.linkCopied'))
  }
  return (
    <section aria-label={t('meet.recent')}>
      <h2 className="mb-2 text-base font-semibold">{t('meet.recent')}</h2>
      {rooms.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('meet.recentEmpty')}</p>
      ) : (
        <ul className="divide-y divide-border border-y border-border">
          {rooms.map((room) => (
            <li key={room.code} className="flex items-center gap-1">
              <Link href={room.link} className="flex h-row min-w-0 flex-1 items-center gap-3 rounded-md px-2 text-foreground no-underline outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/40">
                <Icon icon={VideoIcon} size={16} className="text-muted-foreground" />
                <span className="truncate text-sm">{room.title || t('meet.untitled')}</span>
                <span className="ml-auto truncate text-xs text-muted-foreground">
                  {room.code} · {t('meet.created', { when: format.dateTime(room.createdAt) })}
                </span>
              </Link>
              <IconButton small icon={CopyIcon} label={t('meet.copyLink')} onClick={() => void copy(room)} />
              <IconButton small icon={ExternalLinkIcon} label={t('meet.open')} onClick={() => router.visit(room.link)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
