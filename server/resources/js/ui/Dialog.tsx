import type { ReactNode } from 'react'
import DialogActionsMui from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogTitle from '@mui/material/DialogTitle'
import MuiDialog from '@mui/material/Dialog'
import { IconButton } from './Button'
import { XIcon } from 'lucide-react'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  closeLabel?: string
  children?: ReactNode
  actions?: ReactNode
  width?: number
}

export function Dialog({ open, onOpenChange, title, description, closeLabel, children, actions, width }: Props) {
  return (
    <MuiDialog open={open} onClose={() => onOpenChange(false)} maxWidth={false} slotProps={{ paper: { sx: { width: width ? `min(calc(100vw - 32px), ${width}px)` : 'min(calc(100vw - 32px), 560px)' } } }}>
      <DialogTitle>{title}</DialogTitle>
      {closeLabel ? (
        <IconButton icon={XIcon} label={closeLabel} onClick={() => onOpenChange(false)} style={{ position: 'absolute', right: 12, top: 14 }} />
      ) : null}
      {description || children ? (
        <DialogContent>
          {description ? <DialogContentText>{description}</DialogContentText> : null}
          {children}
        </DialogContent>
      ) : null}
      {actions ? <DialogActionsMui>{actions}</DialogActionsMui> : null}
    </MuiDialog>
  )
}

export function DialogActions({ children }: { children: ReactNode }) {
  return <DialogActionsMui>{children}</DialogActionsMui>
}
