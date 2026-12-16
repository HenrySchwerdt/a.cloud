import { useState } from 'react'
import { usePage } from '@inertiajs/react'
import Box from '@mui/material/Box'
import TableCell from '@mui/material/TableCell'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import type { FileEntry } from '@/types/api'
import { useFormat, useT } from '@/i18n'
import { Avatar } from '@/ui/Avatar'
import { FileTypeIcon } from '@/ui/FileTypeIcon'
import { Icon } from '@/ui/Icon'
import { IconButton } from '@/ui/Button'
import { Menu, type MenuEntry, type MenuItemEntry } from '@/ui/Menu'
import { useDropTarget } from '@/ui/hooks/dnd'
import { prefetchFolder, type EntryBinding } from './binding'
import { DownloadIcon, EllipsisVerticalIcon, PenLineIcon, StarIcon, UserPlusIcon, UsersIcon } from 'lucide-react'

const QUICK_ORDER = ['share', 'download', 'rename', 'star', 'unstar'] as const
const QUICK_ICONS = { share: UserPlusIcon, download: DownloadIcon, rename: PenLineIcon, star: StarIcon, unstar: StarIcon } as const

function isQuick(entry: MenuEntry): entry is MenuItemEntry & { id: keyof typeof QUICK_ICONS; onSelect: () => void } {
  return (entry.kind === undefined || entry.kind === 'item') && entry.id in QUICK_ICONS && entry.onSelect !== undefined
}

export type Columns = { compact: boolean; owner: boolean; modified: boolean; size: boolean; quick: boolean }

type Props = { entry: FileEntry; index: number; selected: boolean; active: boolean; binding: EntryBinding; columns: Columns }

const muted = { color: 'text.secondary' } as const

export function EntryRow({ entry, index, selected, active, binding, columns }: Props) {
  const t = useT()
  const format = useFormat()
  const me = usePage().props.me
  const [hovered, setHovered] = useState(false)
  const showActions = hovered || selected || active
  const drop = useDropTarget({ enabled: entry.isDir && binding.canDrop, onEntries: binding.onDropEntries, onFiles: binding.onDropFiles })
  const when = format.modified(entry.modifiedAt)
  const modifier = entry.modifiedBy ?? null
  const byMe = modifier !== null && modifier.id === me?.id
  const modifiedText = modifier === null ? when : byMe ? t('files.modifiedByMe', { when }) : t('files.modifiedBy', { when, name: modifier.displayName })
  const entries = showActions ? binding.menu() : []
  const quick = columns.quick && showActions ? QUICK_ORDER.flatMap((id) => entries.filter((candidate) => isQuick(candidate) && candidate.id === id)).filter(isQuick) : []
  return (
    <TableRow
      id={`entry-${entry.id}`}
      role="row"
      aria-rowindex={index + 2}
      aria-selected={selected}
      selected={selected}
      hover
      data-entry={entry.id}
      data-active={active || undefined}
      draggable={binding.draggable}
      onClick={binding.onClick}
      onDoubleClick={binding.onDoubleClick}
      onContextMenu={binding.onContextMenu}
      onDragStart={binding.onDragStart}
      onDragEnd={binding.onDragEnd}
      onPointerEnter={() => {
        setHovered(true)
        prefetchFolder(entry)
      }}
      onPointerLeave={() => setHovered(false)}
      {...drop.bind}
      sx={{ cursor: 'default', outline: drop.isOver ? '2px solid var(--mui-palette-primary-main)' : 'none', outlineOffset: -2, '&:hover .row-actions, &:focus-within .row-actions': { opacity: 1 } }}
    >
      <TableCell role="gridcell">
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, minWidth: 0 }}>
          <FileTypeIcon mime={entry.mime} name={entry.name} isDir={entry.isDir} shared={entry.isShared} />
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography variant="body1" noWrap sx={{ color: 'text.primary', fontWeight: 450 }}>
              {entry.name}
            </Typography>
            {columns.compact ? (
              <Typography variant="body2" noWrap sx={muted}>
                {entry.isDir ? modifiedText : `${modifiedText} · ${format.bytes(entry.size)}`}
              </Typography>
            ) : null}
          </Box>
          {entry.isStarred ? <Box component="span" sx={{ display: 'inline-flex', flex: 'none', ...muted }}><Icon icon={StarIcon} filled size={16} /></Box> : null}
          {entry.isShared ? <Box component="span" sx={{ display: 'inline-flex', flex: 'none', ...muted }}><Icon icon={UsersIcon} size={16} /></Box> : null}
        </Box>
      </TableCell>
      {columns.owner ? (
        <TableCell role="gridcell">
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
            <Avatar name={entry.owner.displayName} id={entry.owner.id} size={24} />
            <Typography variant="body1" noWrap sx={muted}>
              {entry.owner.id === me?.id ? t('files.owner.me') : entry.owner.displayName}
            </Typography>
          </Box>
        </TableCell>
      ) : null}
      {columns.modified ? (
        <TableCell role="gridcell">
          <Typography variant="body1" noWrap sx={muted}>
            {modifiedText}
          </Typography>
        </TableCell>
      ) : null}
      {columns.size ? (
        <TableCell role="gridcell">
          <Typography variant="body1" noWrap sx={muted}>
            {entry.isDir ? t('files.folderSize') : format.bytes(entry.size)}
          </Typography>
        </TableCell>
      ) : null}
      <TableCell role="gridcell" align="right">
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
          <Box className="row-actions" sx={{ display: 'flex', opacity: 0, transition: 'opacity 150ms cubic-bezier(0.2, 0, 0, 1)' }}>
            {quick.map((item) => (
              <IconButton key={item.id} small icon={QUICK_ICONS[item.id]} filled={item.id === 'unstar'} label={typeof item.label === 'string' ? item.label : item.id} onClick={item.onSelect} />
            ))}
          </Box>
          {showActions ? <Menu align="end" trigger={<IconButton small icon={EllipsisVerticalIcon} label={t('files.moreActions')} onClick={binding.onContextMenu} />} entries={entries} /> : <Box sx={{ width: 40, height: 40 }} />}
        </Box>
      </TableCell>
    </TableRow>
  )
}
