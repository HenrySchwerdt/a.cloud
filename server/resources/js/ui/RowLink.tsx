import { Link } from '@inertiajs/react'
import type { ComponentProps } from 'react'
import { cn } from './shadcn/utils'

export function RowLink({ className, ...rest }: ComponentProps<typeof Link>) {
  return <Link data-slot="row-link" className={cn('flex min-h-row w-full min-w-0 items-center gap-3 rounded-md px-2 text-left text-base text-foreground no-underline outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/40', className)} {...rest} />
}
