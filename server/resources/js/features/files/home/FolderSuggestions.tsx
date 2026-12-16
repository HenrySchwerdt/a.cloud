import { EllipsisVerticalIcon, FolderIcon } from 'lucide-react'
import type { FileEntry } from '@/types/api'
import { useT } from '@/i18n'
import { IconButton } from '@/ui/Button'
import { FileTypeIcon } from '@/ui/FileTypeIcon'
import { Menu } from '@/ui/Menu'
import { Tile, TileGrid } from '@/ui/kit'
import { openEntry } from '../openEntry'

export function FolderSuggestions({ folders }: { folders: readonly FileEntry[] }) {
  const t = useT()
  return (
    <TileGrid size="wide">
      {folders.slice(0, 4).map((folder) => (
        <div key={folder.id} className="relative grid">
          <Tile onClick={() => openEntry(folder)}>
            <FileTypeIcon mime={folder.mime} name={folder.name} isDir shared={folder.isShared} size={20} />
            <span className="truncate pr-8 font-medium">{folder.name}</span>
          </Tile>
          <div className="absolute top-2 right-2">
            <Menu trigger={<IconButton small icon={EllipsisVerticalIcon} label={t('files.moreActions')} />} align="end" entries={[{ id: 'open', label: t('files.action.open'), icon: FolderIcon, onSelect: () => openEntry(folder) }]} />
          </div>
        </div>
      ))}
    </TileGrid>
  )
}
