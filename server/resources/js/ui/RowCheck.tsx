import { Checkbox } from './shadcn/checkbox'
import { cn } from './shadcn/utils'
import { MinusIcon } from 'lucide-react'

type Props = { checked: boolean | 'indeterminate'; onChange: (checked: boolean) => void; label: string; className?: string }

export function RowCheck({ checked, onChange, label, className }: Props) {
  return (
    <Checkbox checked={checked} onCheckedChange={(next) => onChange(next === true)} aria-label={label} className={cn(checked === 'indeterminate' && 'border-primary bg-primary text-primary-foreground', className)}>
      {checked === 'indeterminate' ? <MinusIcon className="size-3" strokeWidth={3} /> : null}
    </Checkbox>
  )
}
