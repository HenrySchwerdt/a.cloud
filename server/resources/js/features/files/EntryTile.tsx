import { useState } from 'react'
import { urls } from '@/http/url'
import { useT } from '@/i18n'
import type { FileEntry } from '@/types/api'
import { FileTypeIcon } from '@/ui/FileTypeIcon'
import { IconButton } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Menu } from '@/ui/Menu'
import { useDropTarget } from '@/ui/hooks/dnd'
import { cn } from '@/ui/shadcn/utils'
import { prefetchFolder, type EntryBinding } from './binding'
import { EllipsisVerticalIcon, StarIcon } from 'lucide-react'
import { Thumbnail } from '@/ui/Thumbnail'

type Props = { entry: FileEntry; index: number; selected: boolean; active: boolean; binding: EntryBinding }

export function EntryTile({ entry, index, selected, active, binding }: Props) {
  const t = useT()
  const [broken, setBroken] = useState(false)
  const drop = useDropTarget({ enabled: entry.isDir && binding.canDrop, onEntries: binding.onDropEntries, onFiles: binding.onDropFiles })
  const showThumb = !entry.isDir && entry.hasThumbnail && !broken
  return (
    <div
      id={`entry-${entry.id}`}
      role="gridcell"
      aria-colindex={index + 1}
      aria-selected={selected}
      data-entry={entry.id}
      data-active={active || undefined}
      draggable={binding.draggable}
      onClick={binding.onClick}
      onDoubleClick={binding.onDoubleClick}
      onContextMenu={binding.onContextMenu}
      onDragStart={binding.onDragStart}
      onDragEnd={binding.onDragEnd}
      onPointerEnter={() => prefetchFolder(entry)}
      {...drop.bind}
      className={cn('flex min-w-0 cursor-default flex-col overflow-hidden rounded-md border bg-background', selected ? 'border-primary bg-selected' : 'border-border hover:bg-accent', active && 'ring-2 ring-ring/40', drop.isOver && 'border-primary ring-2 ring-primary')}
    >
      <div className="flex h-row flex-none items-center gap-2 pr-0.5 pl-3">
        <FileTypeIcon mime={entry.mime} name={entry.name} isDir={entry.isDir} shared={entry.isShared} size={18} />
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{entry.name}</span>
        {entry.isStarred ? <Icon icon={StarIcon} filled size={14} className="text-signal-amber" /> : null}
        <Menu align="end" trigger={<IconButton small icon={EllipsisVerticalIcon} label={t('files.moreActions')} onClick={binding.onContextMenu} />} entries={binding.menu()} />
      </div>
      {entry.isDir ? null : (
        <div className="mx-2 mb-2 grid aspect-4/3 place-items-center overflow-hidden rounded-sm bg-muted">
          {showThumb ? <Thumbnail src={urls.thumbnail(entry)} loading="lazy" draggable={false} onError={() => setBroken(true)} /> : <FileTypeIcon mime={entry.mime} name={entry.name} isDir={false} size={48} />}
        </div>
      )}
    </div>
  )
}
