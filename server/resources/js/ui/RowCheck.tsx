import { Checkbox } from './shadcn/checkbox'

type Props = { checked: boolean | 'indeterminate'; onChange: (checked: boolean) => void; label: string; className?: string }

export function RowCheck({ checked, onChange, label, className }: Props) {
  return <Checkbox checked={checked} onCheckedChange={(next) => onChange(next === true)} aria-label={label} className={className} />
}
