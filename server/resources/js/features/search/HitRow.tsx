import { Link } from '@inertiajs/react'
import type { SearchHit } from '@/types/api'
import { useFormat } from '@/i18n'
import { Icon } from '@/ui/Icon'
import { KIND_ICON } from './kinds'
import { pieces } from './snippet'

export function HitRow({ hit }: { hit: SearchHit }) {
  const format = useFormat()
  return (
    <li>
      <Link href={hit.open} data-hit className="flex gap-3 px-3 py-2 text-foreground no-underline outline-none hover:bg-sidebar focus-visible:bg-accent">
        <Icon icon={KIND_ICON[hit.kind]} size={16} className="mt-0.5 text-muted-foreground" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{hit.title}</span>
          {hit.snippet ? (
            <span className="block text-sm text-muted-foreground wrap-anywhere">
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
          <span className="block truncate text-xs text-subtle">
            {[hit.path, hit.authorName, format.modified(hit.modifiedAt)].filter((part) => part && part !== '').join(' · ')}
          </span>
        </span>
      </Link>
    </li>
  )
}
