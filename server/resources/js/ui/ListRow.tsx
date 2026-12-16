import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Icon } from './Icon'

type Props = { icon?: LucideIcon; title: ReactNode; description?: ReactNode; trailing?: ReactNode }

export function RowList({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <ul data-slot="row-list" aria-label={label} className="m-0 grid list-none divide-y divide-border p-0">
      {children}
    </ul>
  )
}

export function ListRow({ icon, title, description, trailing }: Props) {
  return (
    <li data-slot="list-row" className="flex min-h-row items-center gap-3 py-2">
      {icon ? (
        <span className="shrink-0 text-muted-foreground">
          <Icon icon={icon} size={18} />
        </span>
      ) : null}
      <div className="min-w-0 flex-1">
        <p className="truncate text-base">{title}</p>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {trailing ? <div className="flex shrink-0 items-center gap-1">{trailing}</div> : null}
    </li>
  )
}
