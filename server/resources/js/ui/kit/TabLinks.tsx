import { Link } from '@inertiajs/react'
import { cn } from '../shadcn/utils'

export type TabLink = { id: string; label: string; href: string }

export function TabLinks({ tabs, active, label }: { tabs: readonly TabLink[]; active: string | null; label: string }) {
  return (
    <nav aria-label={label} className="scroll-thin -mb-px flex h-toolbar items-stretch gap-1 overflow-x-auto">
      {tabs.map((tab) => (
        <Link
          key={tab.id}
          href={tab.href}
          aria-current={tab.id === active ? 'page' : undefined}
          className={cn(
            'relative inline-flex items-center px-2 text-sm font-medium whitespace-nowrap text-muted-foreground no-underline outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40',
            'aria-[current=page]:text-foreground aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-2 aria-[current=page]:after:bottom-0 aria-[current=page]:after:h-0.5 aria-[current=page]:after:bg-foreground',
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  )
}
