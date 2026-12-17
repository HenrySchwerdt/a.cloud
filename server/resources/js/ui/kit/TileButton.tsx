import type { ReactNode } from 'react'
import { cn } from '../shadcn/utils'

export function TileButton({ children, onClick, outlined = false }: { children: ReactNode; onClick: () => void; outlined?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn('flex h-12 min-w-0 cursor-pointer items-center justify-start gap-3 rounded-md border bg-background px-4 text-left text-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/40', outlined ? 'border-input' : 'border-border')}
    >
      {children}
    </button>
  )
}
