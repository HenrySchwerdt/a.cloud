import type { ReactNode } from 'react'
import { Popover, PopoverAnchor, PopoverContent } from '../shadcn/popover'

export type Rect = { left: number; top: number; width: number; height: number }

export function rectAnchor(rect: Rect) {
  return { getBoundingClientRect: () => new DOMRect(rect.left, rect.top, rect.width, rect.height) }
}

type Props = { open: boolean; rect: Rect | null; placement?: 'top' | 'bottom'; children: ReactNode; label?: string }

export function FloatingBar({ open, rect, placement = 'top', children, label }: Props) {
  return (
    <Popover open={open && rect !== null}>
      {rect ? <PopoverAnchor virtualRef={{ current: rectAnchor(rect) }} /> : null}
      <PopoverContent role="toolbar" aria-label={label} side={placement} align="center" sideOffset={8} collisionPadding={8} onOpenAutoFocus={(event) => event.preventDefault()} className="flex w-auto items-center gap-1 p-1">
        {children}
      </PopoverContent>
    </Popover>
  )
}
