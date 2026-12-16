import type { ReactNode } from 'react'
import { Floating, type Rect } from './Floating'

type Props = { open: boolean; rect: Rect | null; label: string; children: ReactNode }

export function FloatingToolbar({ open, rect, label, children }: Props) {
  return (
    <Floating open={open} rect={rect} side="top" role="toolbar" label={label} className="flex items-center gap-0.5 p-1">
      {children}
    </Floating>
  )
}
