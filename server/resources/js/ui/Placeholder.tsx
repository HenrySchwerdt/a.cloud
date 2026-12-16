import { cn } from './shadcn/utils'

export function Placeholder({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('h-4 w-full animate-pulse rounded-md bg-muted', className)} />
}
