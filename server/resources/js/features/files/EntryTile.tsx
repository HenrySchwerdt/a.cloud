import { useState } from 'react'
import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import Typography from '@mui/material/Typography'
import { urls } from '@/http/url'
import { useT } from '@/i18n'
import type { FileEntry } from '@/types/api'
import { FileTypeIcon } from '@/ui/FileTypeIcon'
import { fileKind } from '@/ui/fileKind'
import { IconButton } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Menu } from '@/ui/Menu'
import { useDropTarget } from '@/ui/hooks/dnd'
import { prefetchFolder, type EntryBinding } from './binding'
import { EllipsisVerticalIcon, StarIcon } from 'lucide-react'

type Props = {
  entry: FileEntry
  index: number
  left: number
  top: number
  width: number
  height: number
  selected: boolean
  active: boolean
  binding: EntryBinding
}

const surfaceTransition = 'background-color 200ms cubic-bezier(0.2, 0, 0, 1), border-color 200ms cubic-bezier(0.2, 0, 0, 1), box-shadow 200ms cubic-bezier(0.2, 0, 0, 1)'

function tileSx(selected: boolean, over: boolean, left: number, top: number, width: number, height: number) {
  return {
    position: 'absolute',
    left: 0,
    top: 0,
    width,
    height,
    transform: `translate(${left}px, ${top}px)`,
    display: 'flex',
    flexDirection: 'column',
    cursor: 'default',
    overflow: 'hidden',
    transition: surfaceTransition,
    backgroundColor: selected ? 'secondaryContainer.main' : 'background.paper',
    color: selected ? 'secondaryContainer.contrastText' : 'text.primary',
    borderColor: over || selected ? 'primary.main' : 'divider',
    borderWidth: 1,
    borderStyle: 'solid',
    boxSizing: 'border-box',
    '&:hover': { backgroundColor: selected ? 'secondaryContainer.main' : 'action.hover' },
  } as const
}

function Header({ entry, binding, size, compact }: { entry: FileEntry; binding: EntryBinding; size: number; compact: boolean }) {
  const t = useT()
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: compact ? 1 : 1.5, height: 44, flex: 'none', pl: compact ? 1 : 1.5, pr: 0 }}>
      <FileTypeIcon mime={entry.mime} name={entry.name} isDir={entry.isDir} shared={entry.isShared} size={compact ? 18 : size} />
      <Typography variant="subtitle2" noWrap={!compact} sx={{ flex: 1, minWidth: 0, color: 'inherit', ...(compact ? { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', lineHeight: '16px', fontSize: '0.8125rem' } : {}) }}>
        {entry.name}
      </Typography>
      {entry.isStarred && !compact ? <Box component="span" sx={{ display: 'inline-flex', flex: 'none', color: 'text.secondary' }}><Icon icon={StarIcon} filled size={16} /></Box> : null}
      <Menu align="end" trigger={<IconButton small icon={EllipsisVerticalIcon} label={t('files.moreActions')} onClick={binding.onContextMenu} />} entries={binding.menu()} />
    </Box>
  )
}

export function EntryTile({ entry, index, left, top, width, height, selected, active, binding }: Props) {
  const [broken, setBroken] = useState(false)
  const drop = useDropTarget({ enabled: entry.isDir && binding.canDrop, onEntries: binding.onDropEntries, onFiles: binding.onDropFiles })
  const common = {
    id: `entry-${entry.id}`,
    'aria-selected': selected,
    'data-entry': entry.id,
    'data-active': active || undefined,
    draggable: binding.draggable,
    onClick: binding.onClick,
    onDoubleClick: binding.onDoubleClick,
    onContextMenu: binding.onContextMenu,
    onDragStart: binding.onDragStart,
    onDragEnd: binding.onDragEnd,
    onPointerEnter: () => prefetchFolder(entry),
    ...drop.bind,
  }
  if (entry.isDir) {
    return (
      <Card role="gridcell" aria-colindex={index + 1} sx={{ ...tileSx(selected, drop.isOver, left, top, width, height), justifyContent: 'center', borderRadius: 2 }} {...common}>
        <Header entry={entry} binding={binding} size={24} compact={width < 200} />
      </Card>
    )
  }
  const showThumb = entry.hasThumbnail && !broken
  return (
    <Card role="gridcell" aria-colindex={index + 1} sx={{ ...tileSx(selected, drop.isOver, left, top, width, height), borderRadius: 2 }} {...common}>
      <Header entry={entry} binding={binding} size={20} compact={width < 200} />
      <Box sx={{ flex: 1, minHeight: 0, mx: 1, mb: 1, borderRadius: 2, overflow: 'hidden', backgroundColor: showThumb ? 'background.paper' : `color-mix(in srgb, var(--mui-palette-fileType-${fileKind(entry.mime, entry.name, false)}) 7%, var(--mui-palette-background-paper))`, display: 'grid', placeItems: 'center' }}>
        {showThumb ? (
          <Box component="img" src={urls.thumbnail(entry)} alt="" loading="lazy" draggable={false} onError={() => setBroken(true)} sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
        ) : (
          <FileTypeIcon mime={entry.mime} name={entry.name} isDir={false} size={64} />
        )}
      </Box>
    </Card>
  )
}
