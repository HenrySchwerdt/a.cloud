import type { ReactNode } from 'react'

export function Tile({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex h-12 min-w-0 cursor-pointer items-center gap-3 rounded-md border border-border bg-background px-3 text-left text-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/40">
      {children}
    </button>
  )
}
