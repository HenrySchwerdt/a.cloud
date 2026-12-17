import type { ReactElement, ReactNode } from 'react'
import { glyph, type LucideIcon } from '../Icon'
import { Popover, PopoverAnchor, PopoverContent } from '../shadcn/popover'
import { cn } from '../shadcn/utils'
import { rectAnchor, type Rect } from './FloatingBar'

export type Suggestion = { id: string; label: string; description?: string; icon?: LucideIcon | ReactElement; trailing?: ReactNode; group?: string }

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

export function SuggestList({ open, rect, label, items, active, emptyText, onPick, onHover }: Props) {
  return (
    <Popover open={open && rect !== null}>
      {rect ? <PopoverAnchor virtualRef={{ current: rectAnchor(rect) }} /> : null}
      <PopoverContent role="listbox" aria-label={label} side="bottom" align="start" sideOffset={6} collisionPadding={8} onOpenAutoFocus={(event) => event.preventDefault()} className="max-h-85 w-75 overflow-y-auto py-1 px-0">
        {items.length === 0 ? <p className="px-3 py-2 text-sm text-muted-foreground">{emptyText}</p> : null}
        {items.map((item, index) => (
          <div key={item.id}>
            {item.group && item.group !== items[index - 1]?.group ? <p className="block px-3 pt-2 pb-0.5 text-xs text-muted-foreground">{item.group}</p> : null}
            <button
              type="button"
              role="option"
              aria-selected={index === active}
              tabIndex={-1}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => onHover?.(index)}
              onClick={() => onPick(index)}
              className={cn('flex w-full cursor-pointer items-center justify-start gap-3 px-3 py-1.5 text-left text-sm', index === active && 'bg-accent')}
            >
              {item.icon ? <span className="flex text-muted-foreground">{glyph(item.icon)}</span> : null}
              <span className="min-w-0 flex-1">
                <span className="block truncate">{item.label}</span>
                {item.description ? <span className="block truncate text-xs text-muted-foreground">{item.description}</span> : null}
              </span>
              {item.trailing}
            </button>
          </div>
        ))}
      </PopoverContent>
    </Popover>
  )
}
