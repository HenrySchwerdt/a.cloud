import type { ReactNode } from 'react'
import { cn } from './shadcn/utils'

export function RowList({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <ul data-slot="row-list" aria-label={label} className={cn('m-0 list-none divide-y p-0 divide-border overflow-hidden rounded-md border border-border bg-card', className)}>
      {children}
    </ul>
  )
}

type Props = { children: ReactNode; href?: string; onClick?: () => void; unread?: boolean; selected?: boolean; className?: string }

const ROW = 'flex min-h-row w-full items-center gap-3 px-3 text-left text-sm'

export function RowItem({ children, href, onClick, unread, selected, className }: Props) {
  const classes = cn(ROW, (href || onClick) && 'cursor-pointer no-underline outline-none hover:bg-sidebar focus-visible:bg-sidebar', unread && 'font-medium', selected && 'bg-selected', className)
  return (
    <li data-slot="row-item" className="list-none">
      {href ? (
        <a href={href} onClick={onClick ? (event) => { event.preventDefault(); onClick() } : undefined} className={classes}>
          {children}
        </a>
      ) : onClick ? (
        <button type="button" onClick={onClick} className={classes}>
          {children}
        </button>
      ) : (
        <div className={classes}>{children}</div>
      )}
    </li>
  )
}
