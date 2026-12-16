import type { ReactNode } from 'react'
import { PopoverAnchor, Popover, PopoverContent } from '../shadcn/popover'
import { cn } from '../shadcn/utils'

export type InputSuggestion = { id: string; label: ReactNode }

type Props = {
  anchor: HTMLElement | null
  label: string
  options: readonly InputSuggestion[]
  active: number
  onPick: (index: number) => void
  id: string
}

export function InputSuggestions({ anchor, label, options, active, onPick, id }: Props) {
  const open = anchor !== null && options.length > 0
  return (
    <Popover open={open}>
      <PopoverAnchor virtualRef={{ current: anchor }} />
      <PopoverContent
        id={id}
        role="listbox"
        aria-label={label}
        align="start"
        sideOffset={0}
        className="max-h-70 min-w-50 w-auto overflow-y-auto p-1"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
      >
        {options.map((option, index) => (
          <div
            key={option.id}
            id={`${id}-${index}`}
            role="option"
            aria-selected={index === active}
            tabIndex={-1}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onPick(index)}
            className={cn('flex min-h-control w-full cursor-pointer items-center rounded-sm px-2 py-1 text-sm hover:bg-accent', index === active && 'bg-accent')}
          >
            {option.label}
          </div>
        ))}
      </PopoverContent>
    </Popover>
  )
}
