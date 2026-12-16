import { useRef, useState } from 'react'
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Popover from '@mui/material/Popover'
import Tooltip from '@mui/material/Tooltip'
import { useT } from '@/i18n'
import { useElementSize } from '@/ui/hooks/useElementSize'
import type { BoundCommand } from '../commands/types'
import { OfficeIcon } from '../icons/OfficeIcon'
import { CommandSearch } from './CommandSearch'
import { ModeSwitch } from './ModeSwitch'
import { TOOL_GAP, fitToolbar } from './toolbarFit'
import { ToolItemView } from './ToolItems'
import type { MenuSpec, ModeId, ToolItem } from './types'

const MORE_WIDTH = 32

type Props = {
  items: readonly ToolItem[]
  menus: readonly MenuSpec[]
  commands: ReadonlyMap<string, BoundCommand>
  mode: ModeId
  onModeChange: (mode: ModeId) => void
  onCollapse: () => void
}

function visibleIn(items: readonly ToolItem[], mode: ModeId): readonly ToolItem[] {
  if (mode === 'edit') return items
  return items.filter((item) => item.kind === 'divider' || ('editing' in item && item.editing === false))
}

export function Toolbar({ items, menus, commands, mode, onModeChange, onCollapse }: Props) {
  const t = useT()
  const area = useRef<HTMLDivElement>(null)
  const { width } = useElementSize(area)
  const [more, setMore] = useState<HTMLElement | null>(null)
  const { shown, hidden } = fitToolbar(visibleIn(items, mode), width, MORE_WIDTH)
  return (
    <Box
      role="toolbar"
      aria-label={t('office.toolbar')}
      sx={{ display: 'flex', alignItems: 'center', height: 40, mx: { xs: 1, md: '20px' }, mb: '4px', pl: '9px', pr: '10px', borderRadius: '20px', bgcolor: 'surfaceContainerHigh', gap: 0.5, flex: 'none' }}
    >
      <CommandSearch menus={menus} commands={commands} />
      <Box ref={area} sx={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: `${TOOL_GAP}px`, overflow: 'hidden', pl: 0.5 }}>
        {shown.map((item) => (
          <ToolItemView key={item.id} item={item} />
        ))}
        {hidden.length > 0 ? (
          <Tooltip title={t('office.toolbar.more')}>
            <IconButton size="small" aria-label={t('office.toolbar.more')} aria-haspopup="true" onClick={(event) => setMore(event.currentTarget)} sx={{ width: 32, height: 32, p: 0, flex: 'none' }}>
              <OfficeIcon name="more_vert" size={20} />
            </IconButton>
          </Tooltip>
        ) : null}
      </Box>
      <Popover
        open={more !== null && hidden.length > 0}
        anchorEl={more}
        onClose={() => setMore(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { mt: 0.5, p: 0.5, borderRadius: '20px', display: 'flex', alignItems: 'center', gap: `${TOOL_GAP}px`, maxWidth: 'calc(100vw - 32px)', flexWrap: 'wrap' } } }}
      >
        {hidden.map((item) => (
          <ToolItemView key={item.id} item={item} />
        ))}
      </Popover>
      <ModeSwitch mode={mode} onChange={onModeChange} />
      <Box role="separator" aria-orientation="vertical" sx={{ width: '1px', height: 20, bgcolor: 'outlineVariant', mx: 0.5 }} />
      <Tooltip title={t('office.toolbar.collapse')}>
        <IconButton size="small" aria-label={t('office.toolbar.collapse')} onClick={onCollapse} sx={{ width: 32, height: 32, p: 0 }}>
          <OfficeIcon name="keyboard_arrow_up" size={22} />
        </IconButton>
      </Tooltip>
    </Box>
  )
}
