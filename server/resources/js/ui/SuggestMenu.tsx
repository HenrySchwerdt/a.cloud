import type { ReactElement } from 'react'
import { Floating, type Rect } from './Floating'
import { glyph, type LucideIcon } from './Icon'
import { cn } from './shadcn/utils'

export type Suggestion = { id: string; label: string; description?: string; icon?: LucideIcon | ReactElement; group?: string }

type Props = {
  open: boolean
  rect: Rect | null
  label: string
  items: readonly Suggestion[]
  active: number
  emptyText: string
  onPick: (index: number) => void
  onHover?: (index: number) => void
}

export function SuggestMenu({ open, rect, label, items, active, emptyText, onPick, onHover }: Props) {
  return (
    <Floating open={open} rect={rect} role="listbox" label={label} className="scroll-thin max-h-85 w-75 overflow-y-auto p-1">
      {items.length === 0 ? <p className="px-2 py-2 text-sm text-muted-foreground">{emptyText}</p> : null}
      {items.map((item, index) => (
        <div key={item.id}>
          {item.group && item.group !== items[index - 1]?.group ? <p className="px-2 pt-2 pb-0.5 text-xs text-subtle">{item.group}</p> : null}
          <div
            role="option"
            aria-selected={index === active}
            tabIndex={-1}
            onMouseDown={(event) => event.preventDefault()}
            onMouseEnter={() => onHover?.(index)}
            onClick={() => onPick(index)}
            className={cn('flex min-h-control cursor-pointer items-center gap-2 rounded-sm px-2 text-left text-sm', index === active && 'bg-accent')}
          >
            {item.icon ? <span className="inline-flex shrink-0 text-muted-foreground">{glyph(item.icon, 16)}</span> : null}
            <span className="min-w-0 flex-1">
              <span className="block truncate">{item.label}</span>
              {item.description ? <span className="block truncate text-xs text-muted-foreground">{item.description}</span> : null}
            </span>
          </div>
        </div>
      ))}
    </Floating>
  )
}
