import type { LucideIcon } from 'lucide-react'
import { Icon } from './Icon'
import { cn } from './shadcn/utils'

export type SegmentOption<T extends string> = { id: T; label: string; icon?: LucideIcon }

type Props<T extends string> = { label: string; value: T; options: readonly SegmentOption<T>[]; onChange: (value: T) => void; block?: boolean }

export function Segmented<T extends string>({ label, value, options, onChange, block }: Props<T>) {
  return (
    <div data-slot="segmented" role="radiogroup" aria-label={label} className={cn('inline-flex h-control items-stretch gap-0.5 rounded-md border border-input bg-muted p-0.5', block && 'flex w-full')}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          role="radio"
          aria-checked={option.id === value}
          onClick={() => onChange(option.id)}
          className={cn(
            'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-sm px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
            block && 'flex-1',
            option.id === value ? 'bg-background font-medium text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {option.icon ? <Icon icon={option.icon} size={16} /> : null}
          {option.label}
        </button>
      ))}
    </div>
  )
}
