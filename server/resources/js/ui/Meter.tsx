import { cn } from './shadcn/utils'

type Props = { value: number; label: string; className?: string; progress?: boolean }

export function Meter({ value, label, className, progress = false }: Props) {
  const share = Math.min(Math.max(Number.isFinite(value) ? value : 0, 0), 1)
  const percent = Math.round(share * 100)
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} data-slot="meter" className={cn('h-1.5 w-full overflow-hidden rounded-sm bg-muted', className)}>
      <div className={cn('h-full rounded-sm', share >= 0.9 && !progress ? 'bg-destructive' : 'bg-muted-foreground')} style={{ width: `${percent}%` }} />
    </div>
  )
}
