import type { ReactElement, ReactNode } from 'react'
import { Popover as Root, PopoverContent, PopoverTrigger } from './shadcn/popover'

type Props = { trigger: ReactElement; label: string; children: ReactNode; open?: boolean; onOpenChange?: (open: boolean) => void; align?: 'start' | 'center' | 'end'; size?: 'fit' | 'menu' | 'panel'; flush?: boolean }

const SIZES = { fit: 'w-auto', menu: 'w-80', panel: 'w-96' }

export function Popover({ trigger, label, children, open, onOpenChange, align = 'start', size = 'fit', flush = false }: Props) {
  return (
    <Root open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent align={align} aria-label={label} className={`${SIZES[size]} max-w-[calc(100vw-1rem)] ${flush ? 'p-0' : 'p-2'}`}>
        {children}
      </PopoverContent>
    </Root>
  )
}
