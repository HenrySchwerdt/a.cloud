import type { KeyboardEventHandler, ReactNode } from 'react'
import Dialog from '@mui/material/Dialog'

export function FullscreenDialog({ label, onClose, onKeyDown, children }: { label: string; onClose: () => void; onKeyDown?: KeyboardEventHandler; children: ReactNode }) {
  return (
    <Dialog fullScreen open onClose={onClose} aria-label={label} onKeyDown={onKeyDown}
      slotProps={{ paper: { sx: { backgroundColor: 'scrim', color: 'common.white', backgroundImage: 'none' } } }}>
      {children}
    </Dialog>
  )
}
