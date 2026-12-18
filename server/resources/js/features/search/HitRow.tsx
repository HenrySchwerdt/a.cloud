import { Link } from '@inertiajs/react'
import { EllipsisVerticalIcon } from 'lucide-react'
import type { SearchHit, SearchKind } from '@/types/api'
import { useConnect, type TopicApp } from '@/features/connect/light'
import { useFormat, useT } from '@/i18n'
import { IconButton } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Menu } from '@/ui/Menu'
import { KIND_ICON } from './kinds'
import { pieces } from './snippet'

const TOPIC_APP: Partial<Record<SearchKind, TopicApp>> = {
  mail: 'mail',
  chat: 'chat',
  event: 'calendar',
  issue: 'projects',
  wiki: 'wiki',
}

export function HitRow({ hit }: { hit: SearchHit }) {
  const t = useT()
  const format = useFormat()
  const connect = useConnect()
  const where = [hit.container, hit.path, hit.authorName].filter((part) => part !== null && part !== '').join(' · ')
  const suite =
    hit.kind === 'file'
      ? connect.file({ id: hit.id, name: hit.title, link: hit.open })
      : hit.kind === 'person' || hit.kind === 'contact'
        ? []
        : connect.topic({ title: hit.title, text: hit.snippet?.text, link: hit.open }, TOPIC_APP[hit.kind])
  return (
    <li className="group flex items-center gap-1 pr-2 hover:bg-sidebar focus-within:bg-sidebar">
      <Link href={hit.open} data-hit className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 px-3 py-1.5 text-foreground no-underline outline-none focus-visible:bg-accent">
        <span className="flex h-6 items-center gap-3">
          <Icon icon={KIND_ICON[hit.kind]} size={16} className="shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{hit.title}</span>
          <span className="hidden max-w-64 shrink-0 truncate text-sm text-muted-foreground sm:block">{where}</span>
          <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{format.modified(hit.modifiedAt)}</span>
        </span>
        {hit.snippet ? (
          <span className="line-clamp-2 pl-7 text-sm text-muted-foreground wrap-anywhere">
            {pieces(hit.snippet.text, hit.snippet.marks).map((piece, index) =>
              piece.marked ? (
                <mark key={index} className="bg-transparent font-medium text-foreground">
                  {piece.text}
                </mark>
              ) : (
                <span key={index}>{piece.text}</span>
              ),
            )}
          </span>
        ) : null}
        <span className="truncate pl-7 text-xs text-subtle sm:hidden">{where}</span>
      </Link>
      {suite.length > 0 ? (
        <span className="shrink-0 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100">
          <Menu align="end" trigger={<IconButton small icon={EllipsisVerticalIcon} label={t('connect.title')} />} entries={suite} />
        </span>
      ) : null}
    </li>
  )
}
