import { Icon } from './Icon'
import { fileKind, KIND_ICON } from './fileKind'

type Props = { mime: string; name: string; isDir: boolean; size?: number; shared?: boolean }

export function FileTypeIcon({ mime, name, isDir, size = 24, shared = false }: Props) {
  const kind = fileKind(mime, name, isDir)
  const icon = isDir && shared ? 'folder_shared' : KIND_ICON[kind]
  return <Icon name={icon} size={size} filled sx={{ color: `fileType.${kind}` }} />
}
