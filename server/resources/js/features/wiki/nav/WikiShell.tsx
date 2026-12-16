import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { NAV_SLOT, useSlot } from '@/ui/hooks/slot'
import { WikiNav } from './WikiNav'

export function WikiShell({ children }: { children: ReactNode }) {
  const slot = useSlot(NAV_SLOT)
  return (
    <>
      {slot ? createPortal(<WikiNav />, slot) : null}
      <div className="h-full min-h-0">{children}</div>
    </>
  )
}
