import type { HomeChat } from '@/types/api'
import { useT } from '@/i18n'
import { RowItem, RowList } from '@/ui/RowList'

export function HomeChatCard({ chat }: { chat: HomeChat }) {
  const t = useT()
  return (
    <section aria-labelledby="home-chat" className="grid content-start gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="home-chat" className="text-md font-semibold">
          {t('home.chat.title')}
        </h2>
        {chat.unread > 0 ? <span className="text-xs text-muted-foreground">{t('home.chat.unread', { count: chat.unread })}</span> : null}
      </div>
      {chat.rooms.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('home.chat.empty')}</p>
      ) : (
        <RowList label={t('home.chat.title')}>
          {chat.rooms.map((room) => (
            <RowItem key={room.id} href={`/chat/${encodeURIComponent(room.id)}`} unread>
              <span className="w-32 shrink-0 truncate">{room.name}</span>
              <span className="min-w-0 flex-1 truncate font-normal text-muted-foreground">{room.preview}</span>
              <span className="shrink-0 rounded-sm bg-primary px-1.5 text-xs font-medium text-primary-foreground tabular-nums">{room.unread}</span>
            </RowItem>
          ))}
        </RowList>
      )}
    </section>
  )
}
