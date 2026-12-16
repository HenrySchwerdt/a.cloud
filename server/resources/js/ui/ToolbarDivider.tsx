import { Separator } from './shadcn/separator'
import { cn } from './shadcn/utils'

export function ToolbarDivider({ className }: { className?: string }) {
  return <Separator orientation="vertical" decorative={false} className={cn('mx-2 h-5 flex-none', className)} />
}
