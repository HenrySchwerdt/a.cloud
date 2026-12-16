import type { ReactNode } from 'react'
import { Popover as PopoverPrimitive } from 'radix-ui'
import { surfaceClass } from './shadcn/popover'
import { cn } from './shadcn/utils'

type Props = { anchor: HTMLElement | null; label: string; children: ReactNode; className?: string }

export function FloatingHint({ anchor, label, children, className }: Props) {
  return (
    <PopoverPrimitive.Root open={anchor !== null}>
      {anchor ? <PopoverPrimitive.Anchor virtualRef={{ current: anchor }} /> : null}
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          data-slot="floating-hint"
          role="status"
          aria-label={label}
          side="bottom"
          align="start"
          sideOffset={4}
          collisionPadding={8}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          className={cn(surfaceClass, 'pointer-events-none max-w-120 px-3 py-2', className)}
        >
          {children}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}
