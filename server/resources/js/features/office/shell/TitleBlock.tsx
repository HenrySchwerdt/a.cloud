import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import IconButton from '@mui/material/IconButton'
import InputBase from '@mui/material/InputBase'
import Tooltip from '@mui/material/Tooltip'
import { useT } from '@/i18n'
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
  onToggleStar: () => void
  onMove?: () => void
}

const iconButton = { width: 32, height: 32, p: 0, color: 'text.primary' } as const

export function TitleBlock({ file, status, readOnly, compact, onRename, onToggleStar, onMove }: Props) {
  const t = useT()
  const commit = (value: string) => {
    const name = value.trim()
    if (name.length > 0 && name !== file.name) onRename?.(name)
  }
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', height: 28, gap: 0, minWidth: 0, ml: '-8px' }}>
      <InputBase
        key={file.name}
        defaultValue={file.name}
        readOnly={readOnly || !onRename}
        onBlur={(event) => commit(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur()
        }}
        onFocus={(event) => event.target.select()}
        slotProps={{ input: { 'aria-label': t('office.title.rename'), style: { fieldSizing: 'content', minWidth: 40, maxWidth: compact ? 180 : 420, textOverflow: 'ellipsis' } } }}
        sx={{
          height: 28,
          px: '7px',
          borderRadius: '4px',
          fontSize: 18,
          lineHeight: '24px',
          letterSpacing: 0,
          border: '1px solid transparent',
          '&:hover': { borderColor: 'outline' },
          '&.Mui-focused': { borderColor: 'primary.main', boxShadow: (theme) => `0 0 0 1px ${theme.palette.primary.main}` },
        }}
      />
      {compact ? null : (
      <Tooltip title={file.starred ? t('office.title.unstar') : t('office.title.star')}>
        <IconButton aria-label={file.starred ? t('office.title.unstar') : t('office.title.star')} aria-pressed={file.starred} onClick={onToggleStar} sx={iconButton}>
          <OfficeIcon name="star" filled={file.starred} size={20} />
        </IconButton>
      </Tooltip>
      )}
      {compact || !onMove ? null : (
      <Tooltip title={t('office.title.move')}>
        <IconButton aria-label={t('office.title.move')} onClick={onMove} sx={iconButton}>
          <OfficeIcon name="drive_file_move" size={20} />
        </IconButton>
      </Tooltip>
      )}
      <SaveIndicator status={status} />
    </Box>
  )
}

export function MarkLink({ src, label, href }: { src: string; label: string; href: string }) {
  return (
    <ButtonBase href={href} aria-label={label} sx={{ width: 40, height: 40, borderRadius: '8px', flex: 'none', mt: '3px' }}>
      <img src={src} width={38} height={38} alt="" />
    </ButtonBase>
  )
}
