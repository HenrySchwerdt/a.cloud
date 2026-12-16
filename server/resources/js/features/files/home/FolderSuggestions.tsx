import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { FileEntry } from '@/types/api'
import { useT } from '@/i18n'
import { IconButton } from '@/ui/Button'
import { FileTypeIcon } from '@/ui/FileTypeIcon'
import { Menu } from '@/ui/Menu'
import { TileButton } from '@/ui/kit'
import { openEntry } from '../openEntry'
import { EllipsisVerticalIcon, FolderIcon } from 'lucide-react'

export function FolderSuggestions({ folders }: { folders: readonly FileEntry[] }) {
  const t = useT()
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(260px, 100%), 1fr))', gap: 2 }}>
      {folders.slice(0, 4).map((folder) => (
        <Box key={folder.id} sx={{ position: 'relative', display: 'grid' }}>
          <TileButton onClick={() => openEntry(folder)}>
            <FileTypeIcon mime={folder.mime} name={folder.name} isDir shared={folder.isShared} size={24} />
            <Typography variant="subtitle2" noWrap sx={{ pr: 4 }}>
              {folder.name}
            </Typography>
          </TileButton>
          <Box sx={{ position: 'absolute', right: 8, top: 10 }}>
            <Menu trigger={<IconButton small icon={EllipsisVerticalIcon} label={t('files.moreActions')} />} align="end" entries={[{ id: 'open', label: t('files.action.open'), icon: FolderIcon, onSelect: () => openEntry(folder) }]} />
          </Box>
        </Box>
      ))}
    </Box>
  )
}
