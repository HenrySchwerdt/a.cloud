import type { ReactNode } from 'react'
import { MinusIcon, PlusIcon } from 'lucide-react'
import { ToolbarButton } from '@/ui/kit'
import type { EditorLabels } from '../labels'

type Props = { labels: EditorLabels; page: number; pages: number; words: number; zoom: number; min: number; max: number; onZoom: (zoom: number) => void; steps: readonly number[]; extra?: ReactNode; summary?: ReactNode }

export function StatusBar({ labels, page, pages, words, zoom, min, max, steps, onZoom, extra, summary }: Props) {
  const lower = [...steps].reverse().find((step) => step < zoom - 0.001)
  const higher = steps.find((step) => step > zoom + 0.001)
  return (
    <div role="status" data-testid="engine-status" className="flex min-h-control items-center gap-3 border-t border-border bg-background px-3 text-sm text-muted-foreground">
      {summary ?? (
        <>
          <span data-testid="engine-status-page">{labels.pageOf(page, pages)}</span>
          <span data-testid="engine-status-words">{labels.words(words)}</span>
        </>
      )}
      <span className="flex-1" />
      {extra}
      <ToolbarButton label={labels.zoomOut} icon={<MinusIcon className="size-4" />} disabled={lower === undefined || zoom <= min} onClick={() => lower !== undefined && onZoom(lower)} />
      <span aria-label={labels.zoom} data-testid="engine-zoom" className="w-10 text-center">{Math.round(zoom * 100)}%</span>
      <ToolbarButton label={labels.zoomIn} icon={<PlusIcon className="size-4" />} disabled={higher === undefined || zoom >= max} onClick={() => higher !== undefined && onZoom(higher)} />
    </div>
  )
}
