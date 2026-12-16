import { forwardRef, type TextareaHTMLAttributes } from 'react'
import { cn } from './shadcn/utils'

export const AutoTextarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function AutoTextarea({ className, rows = 1, ...rest }, ref) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      data-slot="auto-textarea"
      className={cn('scroll-thin field-sizing-content max-h-40 min-h-control w-full min-w-0 resize-none bg-transparent px-3 py-1.5 text-base text-foreground outline-none placeholder:text-subtle disabled:cursor-not-allowed disabled:opacity-50', className)}
      {...rest}
    />
  )
})
