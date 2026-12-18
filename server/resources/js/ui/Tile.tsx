import type { ReactNode } from 'react'
import { Link } from '@inertiajs/react'
import { cn } from './shadcn/utils'

type Props = { children?: ReactNode; leading?: ReactNode; title?: ReactNode; description?: ReactNode; trailing?: ReactNode; href?: string; onClick?: () => void; selected?: boolean; dashed?: boolean; flush?: boolean; label?: string; className?: string }

export function Tile({ children, leading, title, description, trailing, href, onClick, selected = false, dashed = false, flush = false, label, className }: Props) {
  const pressable = href !== undefined || onClick !== undefined
  const classes = cn(
    'block min-w-0 overflow-hidden rounded-md border border-border bg-card text-left text-sm text-foreground',
    !flush && 'p-3',
    dashed && 'border-dashed',
    pressable && 'cursor-pointer no-underline outline-none hover:bg-sidebar focus-visible:ring-2 focus-visible:ring-ring/40',
    selected && 'border-primary ring-1 ring-primary',
    className,
  )
  const head =
    title === undefined ? null : (
      <span className={cn('flex min-w-0 items-center gap-3', flush && 'p-3')}>
        {leading}
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="truncate font-medium">{title}</span>
          {description ? <span className="truncate text-xs text-muted-foreground">{description}</span> : null}
        </span>
        {trailing}
      </span>
    )
  const body = (
    <>
      {children}
      {head}
    </>
  )
  if (href !== undefined) {
    return (
      <Link data-slot="tile" href={href} onClick={onClick} aria-label={label} aria-current={selected ? 'true' : undefined} className={classes}>
        {body}
      </Link>
    )
  }
  if (onClick) {
    return (
      <button data-slot="tile" type="button" onClick={onClick} aria-label={label} aria-pressed={selected || undefined} className={cn(classes, 'w-full')}>
        {body}
      </button>
    )
  }
  return (
    <div data-slot="tile" aria-label={label} className={classes}>
      {body}
    </div>
  )
}
