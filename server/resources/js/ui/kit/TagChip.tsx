import { XIcon } from 'lucide-react'
import { cn } from '../shadcn/utils'

type Props = { label: string; selected?: boolean; onClick?: () => void; onDelete?: () => void; deleteLabel?: string }

export function TagChip({ label, selected, onClick, onDelete, deleteLabel }: Props) {
  const tone = selected ? 'bg-selected text-selected-foreground' : 'bg-muted text-foreground'
  return (
    <span data-slot="tag-chip" className={cn('inline-flex h-5.5 shrink-0 items-center gap-0.5 rounded-sm text-xs font-medium', tone)}>
      {onClick ? (
        <button type="button" onClick={onClick} className="h-full cursor-pointer rounded-sm px-1.5 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/40">
          {label}
        </button>
      ) : (
        <span className="px-1.5">{label}</span>
      )}
      {onDelete ? (
        <button type="button" aria-label={deleteLabel ?? label} onClick={onDelete} className="-ml-1 inline-flex size-5 cursor-pointer items-center justify-center rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40">
          <XIcon className="size-3" />
        </button>
      ) : null}
    </span>
  )
}
