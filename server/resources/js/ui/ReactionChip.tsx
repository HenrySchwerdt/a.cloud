import { cn } from './shadcn/utils'

type Props = { emoji: string; count: number; mine: boolean; title: string; onToggle: () => void }

export function ReactionChip({ emoji, count, mine, title, onToggle }: Props) {
  return (
    <button
      type="button"
      data-slot="reaction-chip"
      aria-pressed={mine}
      title={title}
      onClick={onToggle}
      className={cn('inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border px-1.5 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring/40', mine ? 'border-primary/40 bg-selected text-selected-foreground' : 'border-border bg-background text-foreground hover:bg-sidebar')}
    >
      <span>{emoji}</span>
      <span className="tabular-nums">{count}</span>
    </button>
  )
}
