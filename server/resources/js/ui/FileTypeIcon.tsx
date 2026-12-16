import Box from '@mui/material/Box'
import { Icon } from './Icon'
import { FolderSymlinkIcon } from 'lucide-react'
import { fileKind, KIND_ICON } from './fileKind'

type Props = { mime: string; name: string; isDir: boolean; size?: number; shared?: boolean }

export function FileTypeIcon({ mime, name, isDir, size = 24, shared = false }: Props) {
  const kind = fileKind(mime, name, isDir)
  const icon = isDir && shared ? FolderSymlinkIcon : KIND_ICON[kind]
  return <Box component="span" sx={{ display: 'inline-flex', flex: 'none', color: `fileType.${kind}` }}><Icon icon={icon} size={size} /></Box>
}
