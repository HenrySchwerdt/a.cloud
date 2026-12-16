import { cn } from './shadcn/utils'

type Props = { steps: readonly string[]; current: number; label: string }

export function Steps({ steps, current, label }: Props) {
  return (
    <ol data-slot="steps" aria-label={label} className="flex items-center gap-2 text-sm">
      {steps.map((step, index) => (
        <li key={step} aria-current={index === current ? 'step' : undefined} className={cn('flex min-w-0 items-center gap-2', index === current ? 'font-medium text-foreground' : 'text-muted-foreground')}>
          <span className={cn('inline-flex size-5 shrink-0 items-center justify-center rounded-sm text-xs', index <= current ? 'bg-primary text-primary-foreground' : 'bg-muted')}>{index + 1}</span>
          <span className="truncate">{step}</span>
          {index < steps.length - 1 ? <span aria-hidden="true" className="h-px w-4 shrink-0 bg-border" /> : null}
        </li>
      ))}
    </ol>
  )
}
