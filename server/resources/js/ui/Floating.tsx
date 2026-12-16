import type { ReactNode } from 'react'
import { Popover as PopoverPrimitive } from 'radix-ui'
import { surfaceClass } from './shadcn/popover'
import { cn } from './shadcn/utils'

export type Rect = { left: number; top: number; width: number; height: number }

type Props = { open: boolean; rect: Rect | null; side?: 'top' | 'bottom'; role?: 'toolbar' | 'listbox'; label: string; className?: string; children: ReactNode }

export function Floating({ open, rect, side = 'bottom', role, label, className, children }: Props) {
  const target = rect ? { getBoundingClientRect: () => new DOMRect(rect.left, rect.top, rect.width, rect.height) } : null
  return (
    <PopoverPrimitive.Root open={open && target !== null}>
      {target ? <PopoverPrimitive.Anchor virtualRef={{ current: target }} /> : null}
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          data-slot="floating"
          role={role}
          aria-label={label}
          side={side}
          align="start"
          sideOffset={6}
          collisionPadding={8}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => event.preventDefault()}
          onFocusOutside={(event) => event.preventDefault()}
          className={cn(surfaceClass, className)}
        >
          {children}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}
