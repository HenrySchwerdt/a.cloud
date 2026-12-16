import type { ReactElement, ReactNode } from 'react'
import { Tooltip as Root, TooltipContent, TooltipTrigger } from '../shadcn/tooltip'

type Props = { label: ReactNode; shortcut?: string; children: ReactElement; placement?: 'top' | 'bottom' | 'left' | 'right' }

export function Tooltip({ label, shortcut, children, placement = 'bottom' }: Props) {
  return (
    <Root>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={placement}>
        {label}
        {shortcut ? <kbd className="font-sans text-xs opacity-70">{shortcut}</kbd> : null}
      </TooltipContent>
    </Root>
  )
}
