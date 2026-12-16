import type { ReactNode } from 'react'
import { Popover as PopoverPrimitive } from 'radix-ui'
import { surfaceClass } from '../shadcn/popover'
import { keepLegacyPopups } from '../shadcn/legacy'
import { cn } from '../shadcn/utils'
import { tokens } from '../theme/tokens'

export type Placement = 'bottom-start' | 'bottom-end' | 'top-start' | 'top-end' | 'right-start' | 'left-start'

type Props = {
  open: boolean
  anchor?: HTMLElement | null
  position?: { x: number; y: number }
  width?: number
  onClose: () => void
  placement?: Placement
  children: ReactNode
  padding?: number
  label?: string
  restoreFocus?: boolean
  rounded?: boolean
}

const PLACES = {
  'bottom-start': { side: 'bottom', align: 'start' },
  'bottom-end': { side: 'bottom', align: 'end' },
  'top-start': { side: 'top', align: 'start' },
  'top-end': { side: 'top', align: 'end' },
  'right-start': { side: 'right', align: 'start' },
  'left-start': { side: 'left', align: 'start' },
} as const satisfies Record<Placement, { side: 'bottom' | 'top' | 'right' | 'left'; align: 'start' | 'end' }>

type Measurable = { getBoundingClientRect: () => DOMRect }

function pointAt(x: number, y: number): Measurable {
  return { getBoundingClientRect: () => new DOMRect(x, y, 0, 0) }
}

export function Surface({ open, anchor, position, width, onClose, placement = 'bottom-start', children, padding = tokens.space.gap, label, restoreFocus = true, rounded = false }: Props) {
  const target: Measurable | null = position ? pointAt(position.x, position.y) : (anchor ?? null)
  const { side, align } = PLACES[placement]
  return (
    <PopoverPrimitive.Root open={open && target !== null} onOpenChange={(next) => (next ? undefined : onClose())}>
      {target ? <PopoverPrimitive.Anchor virtualRef={{ current: target }} /> : null}
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          data-slot="surface"
          role="dialog"
          aria-label={label}
          side={side}
          align={align}
          sideOffset={position ? 0 : 4}
          collisionPadding={8}
          onInteractOutside={keepLegacyPopups}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            if (restoreFocus) anchor?.focus()
          }}
          className={cn(surfaceClass, 'max-w-[calc(100vw-1rem)]', rounded && 'bg-sidebar')}
          style={{ padding, width: width ?? 'max-content' }}
        >
          {children}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}
