import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Typography from '@mui/material/Typography'
import type { FileEntry } from '@/types/api'
import { useFormat, useT } from '@/i18n'
import { FileTypeIcon } from '@/ui/FileTypeIcon'
import { openEntry } from '../openEntry'

export function FolderSuggestions({ folders }: { folders: readonly FileEntry[] }) {
  const t = useT()
  const format = useFormat()
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(232px, 1fr))', gap: 2 }}>
      {folders.map((folder) => (
        <ButtonBase
          key={folder.id}
          onClick={() => openEntry(folder)}
          sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: 2, height: 64, px: 2, borderRadius: '12px', textAlign: 'left', backgroundColor: 'surfaceContainer', transition: 'background-color 200ms cubic-bezier(0.2, 0, 0, 1)', '&:hover': { backgroundColor: 'surfaceContainerHigh' } }}
        >
          <FileTypeIcon mime={folder.mime} name={folder.name} isDir shared={folder.isShared} size={24} />
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle2" noWrap>
              {folder.name}
            </Typography>
            <Typography variant="body2" color="text.secondary" noWrap>
              {t('files.home.folderReason', { when: format.modified(folder.modifiedAt) })}
            </Typography>
          </Box>
        </ButtonBase>
      ))}
    </Box>
  )
}
