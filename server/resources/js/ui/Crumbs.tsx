import { Link } from '@inertiajs/react'
import { Fragment } from 'react'
import { ChevronRightIcon } from 'lucide-react'

export type Crumb = { id: string; label: string; href?: string }

export function Crumbs({ items, label }: { items: readonly Crumb[]; label: string }) {
  return (
    <nav aria-label={label} data-slot="crumbs" className="min-w-0 flex-1">
      <ol className="m-0 flex list-none items-center p-0 gap-1 text-sm text-muted-foreground">
        {items.map((item, index) => (
          <Fragment key={item.id}>
            {index > 0 ? <ChevronRightIcon aria-hidden className="size-3.5 shrink-0 text-subtle" /> : null}
            <li className={index === items.length - 1 ? 'min-w-0 truncate text-foreground' : 'max-w-48 truncate'}>
              {item.href ? (
                <Link href={item.href} className="rounded-sm no-underline outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring/40">
                  {item.label}
                </Link>
              ) : (
                item.label
              )}
            </li>
          </Fragment>
        ))}
      </ol>
    </nav>
  )
}
