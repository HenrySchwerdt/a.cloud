import Box from '@mui/material/Box'
import { InlineInput, Pressable, ToolbarButton } from '@/ui/kit'
import { useT } from '@/i18n'
import { Icon, type LucideIcon } from '@/ui/Icon'
import { OfficeIcon } from '../icons/OfficeIcon'
import type { SaveStatus } from '../port/types'
import { SaveIndicator } from './SaveIndicator'
import type { OfficeFileInfo } from './types'

type Props = {
  file: OfficeFileInfo
  status: SaveStatus
  readOnly: boolean
  compact: boolean
  onRename?: (name: string) => void
  onToggleStar?: () => void
  onMove?: () => void
}

export function TitleBlock({ file, status, readOnly, compact, onRename, onToggleStar, onMove }: Props) {
  const t = useT()
  const commit = (value: string) => {
    const name = value.trim()
    if (name.length > 0 && name !== file.name) onRename?.(name)
  }
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', height: 28, gap: 0, minWidth: 0, ml: '-8px' }}>
      <InlineInput key={file.name} defaultValue={file.name} label={t('office.title.rename')} readOnly={readOnly || !onRename}
        variant="plain" width={`min(${Math.max(4, Math.min(file.name.length + 2, compact ? 20 : 42))}ch, 100%)`} height={28}
        onBlur={(event) => { if (event.target instanceof HTMLInputElement) commit(event.target.value) }} selectOnFocus
        onKeyDown={(event) => { if (event.key === 'Enter' && event.target instanceof HTMLInputElement) event.target.blur() }} />
      {compact || !onToggleStar ? null : <ToolbarButton icon={<OfficeIcon name="star" filled={file.starred} size={20} />} label={file.starred ? t('office.title.unstar') : t('office.title.star')} pressed={file.starred} onClick={onToggleStar} />}
      {compact || !onMove ? null : <ToolbarButton icon={<OfficeIcon name="drive_file_move" size={20} />} label={t('office.title.move')} onClick={onMove} />}
      <SaveIndicator status={status} />
    </Box>
  )
}

export function MarkLink({ icon, label, href }: { icon: LucideIcon; label: string; href: string }) {
  return (
    <Pressable href={href} aria-label={label} sx={{ display: 'grid', placeItems: 'center', width: 36, height: 36, borderRadius: 2, flex: 'none', mt: '3px', '&:hover': { bgcolor: 'action.hover' } }}>
      <Box component="span" sx={{ display: 'inline-flex', flex: 'none', color: 'primary.main' }}><Icon icon={icon} size={24} /></Box>
    </Pressable>
  )
}
