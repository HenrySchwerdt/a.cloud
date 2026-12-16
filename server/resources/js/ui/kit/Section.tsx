import { useState, type ReactNode } from 'react'
import { ChevronDownIcon, ChevronRightIcon } from 'lucide-react'
import { ToolbarButton } from './ToolbarButton'

export function Section({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  const [expanded, setExpanded] = useState(true)
  return (
    <section className="mb-6">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <ToolbarButton label={title} icon={expanded ? ChevronDownIcon : ChevronRightIcon} aria-expanded={expanded} onClick={() => setExpanded(!expanded)} />
          <h2 className="text-base font-semibold">{title}</h2>
        </div>
        {expanded ? actions : null}
      </div>
      {expanded ? children : null}
    </section>
  )
}
