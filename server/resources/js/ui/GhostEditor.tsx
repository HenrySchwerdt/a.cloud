import type { ChangeEventHandler, FocusEventHandler, ReactNode } from 'react'
import { cn } from './shadcn/utils'

type Props = {
  label: string
  value: string
  onChange: ChangeEventHandler<HTMLTextAreaElement>
  onFocus?: FocusEventHandler<HTMLTextAreaElement>
  readOnly?: boolean
  overlay?: ReactNode
  className?: string
}

const SPACE = 'px-1 py-0.5 text-inherit whitespace-pre-wrap break-words'

export function GhostEditor({ label, value, onChange, onFocus, readOnly, overlay, className }: Props) {
  return (
    <div data-slot="ghost-editor" className={cn('relative min-w-0 flex-1 text-foreground', className)}>
      {overlay ? (
        <div aria-hidden className={cn('pointer-events-none absolute inset-0 overflow-hidden', SPACE)}>
          {overlay}
        </div>
      ) : null}
      <textarea
        aria-label={label}
        rows={1}
        value={value}
        readOnly={readOnly}
        onChange={onChange}
        onFocus={onFocus}
        className={cn('block w-full resize-none overflow-hidden bg-transparent caret-foreground outline-none field-sizing-content', SPACE, overlay ? 'text-transparent' : null)}
      />
    </div>
  )
}
