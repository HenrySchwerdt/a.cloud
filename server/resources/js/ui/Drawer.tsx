import type { ReactNode } from 'react'
import { Sheet, SheetContent, SheetTitle } from './shadcn/sheet'

type Props = { open: boolean; onOpenChange: (open: boolean) => void; title: string; side?: 'left' | 'right'; children: ReactNode }

export function Drawer({ open, onOpenChange, title, side = 'left', children }: Props) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={side} aria-describedby={undefined} className="gap-2 overflow-y-auto rounded-r-lg p-2 pb-4">
        <SheetTitle className="sr-only">{title}</SheetTitle>
        {children}
      </SheetContent>
    </Sheet>
  )
}
