import { cn } from './shadcn/utils'

type Props = { steps: readonly string[]; current: number; label: string }

export function StepHeader({ steps, current, label }: Props) {
  return (
    <ol aria-label={label} data-slot="step-header" className="mb-4 flex gap-4 border-b border-border">
      {steps.map((step, index) => (
        <li key={step} aria-current={index === current ? 'step' : undefined} className={cn('-mb-px flex h-control items-center gap-2 border-b-2 text-sm', index === current ? 'border-primary font-medium text-foreground' : 'border-transparent text-muted-foreground')}>
          <span className="text-xs tabular-nums">{index + 1}</span>
          {step}
        </li>
      ))}
    </ol>
  )
}
