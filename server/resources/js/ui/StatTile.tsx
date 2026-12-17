import { Link } from '@inertiajs/react'
import type { LucideIcon } from 'lucide-react'
import { Icon } from './Icon'

type Props = { icon: LucideIcon; label: string; value: string; hint?: string; href?: string }

export function StatTile({ icon, label, value, hint, href }: Props) {
  const body = (
    <>
      <span className="flex items-center gap-2 text-sm text-muted-foreground">
        <Icon icon={icon} size={16} />
        {label}
      </span>
      <span className="text-xl font-semibold tabular-nums">{value}</span>
      {hint ? <span className="text-xs text-subtle">{hint}</span> : null}
    </>
  )
  const classes = 'grid content-start gap-1 rounded-md border border-border bg-background p-3'
  return href ? (
    <Link data-slot="stat-tile" href={href} className={`${classes} hover:bg-sidebar`}>
      {body}
    </Link>
  ) : (
    <div data-slot="stat-tile" className={classes}>
      {body}
    </div>
  )
}
