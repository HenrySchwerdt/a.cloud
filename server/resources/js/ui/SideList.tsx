import { useState, type ReactElement, type ReactNode } from 'react'
import { IconButton } from './Button'
import { Checkbox as CheckboxBase } from './shadcn/checkbox'
import { Menu, type MenuEntry } from './Menu'
import { NavItem, navItemClass } from './NavItem'
import { NavSection } from './kit/NavSection'
import { cn } from './shadcn/utils'
import { glyph, type LucideIcon } from './Icon'
import { ChevronRightIcon, EllipsisVerticalIcon, PlusIcon } from 'lucide-react'

export type SideEntry = {
  id: string
  label: string
  icon: LucideIcon | ReactElement
  href?: string
  active?: boolean
  count?: number | null
  menu?: readonly MenuEntry[]
  menuLabel?: string
  check?: { checked: boolean; onChange: (checked: boolean) => void }
}

type Props = {
  title?: string
  items: readonly SideEntry[]
  add?: { label: string; onClick: () => void }
  collapsible?: boolean
  empty?: ReactNode
}

function CheckRow({ entry }: { entry: SideEntry }) {
  return (
    <label data-slot="nav-item" className={cn(navItemClass, 'cursor-pointer')}>
      <CheckboxBase checked={entry.check?.checked} onCheckedChange={(next) => entry.check?.onChange(next === true)} aria-label={entry.label} />
      {glyph(entry.icon, 16)}
      <span className="flex-1 truncate">{entry.label}</span>
      {entry.count ? <span className="text-xs text-subtle tabular-nums">{entry.count}</span> : null}
    </label>
  )
}

function trailing(entry: SideEntry): ReactNode {
  if (!entry.menu || entry.menu.length === 0) return undefined
  return <Menu align="end" trigger={<IconButton small icon={EllipsisVerticalIcon} label={entry.menuLabel ?? entry.label} />} entries={entry.menu} />
}

function Row({ entry }: { entry: SideEntry }) {
  if (entry.check) {
    return (
      <div className="group/nav relative">
        <CheckRow entry={entry} />
        {entry.menu ? <div className="absolute top-1/2 right-0.5 -translate-y-1/2 md:opacity-0 md:group-focus-within/nav:opacity-100 md:group-hover/nav:opacity-100">{trailing(entry)}</div> : null}
      </div>
    )
  }
  return <NavItem href={entry.href ?? '#'} icon={entry.icon} label={entry.label} active={entry.active ?? false} count={entry.count} trailing={trailing(entry)} prefetch={false} />
}

export function SideList({ title, items, add, collapsible = false, empty }: Props) {
  const [open, setOpen] = useState(true)
  const shown = !collapsible || open
  const action = (
    <span className="flex items-center">
      {add ? <IconButton small icon={PlusIcon} label={add.label} onClick={add.onClick} /> : null}
      {collapsible ? (
        <IconButton small icon={ChevronRightIcon} label={title ?? ''} aria-expanded={open} onClick={() => setOpen(!open)} className={open ? 'rotate-90' : undefined} />
      ) : null}
    </span>
  )
  return (
    <NavSection title={title} action={add || collapsible ? action : undefined}>
      {shown ? (items.length > 0 ? items.map((entry) => <Row key={entry.id} entry={entry} />) : empty) : null}
    </NavSection>
  )
}
