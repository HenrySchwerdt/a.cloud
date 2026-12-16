import type { ReactNode } from 'react'
import { Dialog as Root, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './shadcn/dialog'
import { keepLegacyPopups } from './shadcn/legacy'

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
    <Root open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={closeLabel} style={{ maxWidth: `min(calc(100vw - 2rem), ${width ?? 560}px)` }} onInteractOutside={keepLegacyPopups} {...(description ? {} : { 'aria-describedby': undefined })}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        {children ? <div className="min-w-0">{children}</div> : null}
        {actions ? <DialogFooter>{actions}</DialogFooter> : null}
      </DialogContent>
    </Root>
  )
}

export function DialogActions({ children }: { children: ReactNode }) {
  return <DialogFooter>{children}</DialogFooter>
}
