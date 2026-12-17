import { useState, type ReactNode } from 'react'
import { ToolbarButton } from './ToolbarButton'
import { ChevronDownIcon, ChevronRightIcon } from 'lucide-react'

export function DisclosureSection({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  const [expanded, setExpanded] = useState(true)
  return (
    <section className="mb-6">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <ToolbarButton label={title} icon={expanded ? ChevronDownIcon : ChevronRightIcon} aria-expanded={expanded} onClick={() => setExpanded(!expanded)} />
          <h2 className="text-lg font-semibold">{title}</h2>
        </div>
        {expanded ? actions : null}
      </div>
      {expanded ? children : null}
    </section>
  )
}
