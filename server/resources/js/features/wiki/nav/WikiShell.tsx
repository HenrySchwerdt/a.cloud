import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import Box from '@mui/material/Box'
import { NAV_SLOT, useSlot } from '@/ui/hooks/slot'
import { WikiNav } from './WikiNav'

export function WikiShell({ children }: { children: ReactNode }) {
  const slot = useSlot(NAV_SLOT)
  return (
    <>
      {slot ? createPortal(<WikiNav />, slot) : null}
      <Box sx={{ height: '100%', minHeight: 0, overflowY: 'auto' }}>{children}</Box>
    </>
  )
}
