import type { CSSProperties } from 'react'
import { Checkbox } from './shadcn/checkbox'

type Props = {
  checked: boolean | 'indeterminate'
  onChange: (checked: boolean) => void
  label: string
  disabled?: boolean
  className?: string
  style?: CSSProperties
  testId?: string
}

export function RowCheck({ checked, onChange, label, disabled, className, style, testId }: Props) {
  return (
    <Checkbox
      checked={checked}
      disabled={disabled}
      onCheckedChange={(next) => onChange(next === true)}
      aria-label={label}
      data-testid={testId}
      className={className}
      style={style}
    />
  )
}
