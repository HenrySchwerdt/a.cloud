import { Button } from './Button'
import { useAutoClose } from './hooks/useAutoClose'
import { cn } from './shadcn/utils'

type Props = { open: boolean; message: string; tone?: 'neutral' | 'error'; action?: { label: string; run: () => void }; closeAfter?: number; onClose: () => void }

export function Toast({ open, message, tone = 'neutral', action, closeAfter = 6000, onClose }: Props) {
  useAutoClose(open, closeAfter, onClose)
  if (!open) return null
  return (
    <div role="status" aria-live="polite" data-slot="toast" className={cn('fixed bottom-6 left-1/2 z-1500 flex min-h-control max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-md px-3 text-sm shadow-md', tone === 'error' ? 'bg-destructive text-destructive-foreground' : 'bg-foreground text-background')}>
      <span className="min-w-0 truncate">{message}</span>
      {action ? (
        <Button
          compact
          className="text-inherit hover:bg-background/15 hover:text-inherit"
          onClick={() => {
            onClose()
            action.run()
          }}
        >
          {action.label}
        </Button>
      ) : null}
    </div>
  )
}
