import { SIGNAL_BG, type Signal } from '@/ui/theme/signal'
import { cn } from '@/ui/shadcn/utils'
import type { Occurrence } from '../engine/occurrence'

export function chipClass(occurrence: Occurrence, selected: boolean, dragging = false): string {
  const outlined = occurrence.myStatus === 'needs-action' || occurrence.status === 'tentative' || occurrence.myStatus === 'tentative'
  const calm = !occurrence.busy || occurrence.kind === 'travel' || occurrence.kind === 'focus'
  return cn(
    'absolute box-border cursor-pointer overflow-hidden rounded-sm bg-muted text-foreground outline-none hover:z-9 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/60',
    calm && 'border border-border bg-background',
    outlined && 'border border-dashed border-input bg-background',
    occurrence.myStatus === 'declined' && 'text-muted-foreground line-through opacity-60',
    selected && 'z-3 ring-2 ring-primary',
    dragging && 'opacity-40',
  )
}

export function SignalBar({ signal }: { signal: Signal }) {
  return <span aria-hidden="true" className={cn('absolute inset-y-0 left-0 w-1', SIGNAL_BG[signal])} />
}
