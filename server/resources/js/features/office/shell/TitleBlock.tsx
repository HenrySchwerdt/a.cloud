import { IconLink } from '@/ui/Button'
import { InlineInput, ToolbarButton } from '@/ui/kit'
import { useT } from '@/i18n'
import type { LucideIcon } from '@/ui/Icon'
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
    <div className="-ml-2 flex h-dense min-w-0 items-center">
      <InlineInput key={file.name} defaultValue={file.name} label={t('office.title.rename')} readOnly={readOnly || !onRename}
        variant="title" width={`min(${Math.max(4, Math.min(file.name.length + 2, compact ? 20 : 42))}ch, 100%)`} height={32}
        onBlur={(event) => { if (event.target instanceof HTMLInputElement) commit(event.target.value) }} selectOnFocus
        onKeyDown={(event) => { if (event.key === 'Enter' && event.target instanceof HTMLInputElement) event.target.blur() }} />
      {compact || !onToggleStar ? null : <ToolbarButton className="h-dense min-w-dense" icon={<OfficeIcon name="star" filled={file.starred} size={16} />} label={file.starred ? t('office.title.unstar') : t('office.title.star')} pressed={file.starred} onClick={onToggleStar} />}
      {compact || !onMove ? null : <ToolbarButton className="h-dense min-w-dense" icon={<OfficeIcon name="drive_file_move" size={16} />} label={t('office.title.move')} onClick={onMove} />}
      <SaveIndicator status={status} />
    </div>
  )
}

export function MarkLink({ icon, label, href }: { icon: LucideIcon; label: string; href: string }) {
  return <IconLink href={href} icon={icon} label={label} />
}
