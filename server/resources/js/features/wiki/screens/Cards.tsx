import { Link } from '@inertiajs/react'
import { useFormat, useT } from '@/i18n'
import { RowLink } from '@/ui/RowLink'
import type { WikiRecent, WikiSpaceView } from '@/types/api'

export function SpaceCard({ space }: { space: WikiSpaceView }) {
  const t = useT()
  return (
    <Link href={space.homePageId ? `/wiki/pages/${space.homePageId}` : `/wiki/spaces/${space.key}`} className="flex items-center gap-3 rounded-lg border border-border p-3 text-left no-underline outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/40">
      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-md bg-muted text-xl">
        {space.emoji || '📚'}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-base font-medium">{space.name}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {space.personal ? t('wiki.space.personal') : space.key} · {t(`wiki.role.${space.role}`)}
        </span>
        {space.description ? <span className="block truncate text-sm text-muted-foreground">{space.description}</span> : null}
      </span>
    </Link>
  )
}

export function SpaceGrid({ spaces }: { spaces: readonly WikiSpaceView[] }) {
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {spaces.map((space) => (
        <SpaceCard key={space.id} space={space} />
      ))}
    </div>
  )
}

export function RecentRow({ item }: { item: WikiRecent }) {
  const format = useFormat()
  return (
    <RowLink href={`/wiki/pages/${item.id}`}>
      <span aria-hidden className="w-5 text-center text-md">
        {item.emoji || '📄'}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate">{item.title}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {item.spaceName}
          {item.editor ? ` · ${item.editor}` : ''}
        </span>
      </span>
      <span className="shrink-0 text-xs text-muted-foreground">{format.modified(item.at)}</span>
    </RowLink>
  )
}
