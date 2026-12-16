import { useState, type KeyboardEvent, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import { useT } from '@/i18n'
import { useIsPhone } from '@/ui/hooks/useMediaQuery'
import type { BoundCommand } from '../commands/types'
import { findByShortcut } from '../commands/shortcuts'
import { OfficeIcon } from '../icons/OfficeIcon'
import type { SaveStatus } from '../port/types'
import { pruneMenus } from './pruneMenu'
import { HeaderActions } from './HeaderActions'
import { MenuBar } from './MenuBar'
import { MarkLink, TitleBlock } from './TitleBlock'
import { Toolbar } from './Toolbar'
import type { MenuSpec, ModeId, OfficeFileInfo, OfficeUser, ToolItem } from './types'

export type ShellProps = {
  file: OfficeFileInfo
  user: OfficeUser
  mark: string
  markLabel: string
  homeHref: string
  menus: readonly MenuSpec[]
  commands: ReadonlyMap<string, BoundCommand>
  toolbar: readonly ToolItem[]
  status: SaveStatus
  readOnly: boolean
  showHistory: boolean
  headerExtra?: ReactNode
  onRename?: (name: string) => void
  onToggleStar: () => void
  onMove?: () => void
  onShare: () => void
  onCopyLink: () => void
  onHistory?: () => void
  onComments?: () => void
  mode: ModeId
  onModeChange: (mode: ModeId) => void
  children: ReactNode
}

export function EditorShell(props: ShellProps) {
  const t = useT()
  const phone = useIsPhone()
  const [collapsed, setCollapsed] = useState(false)
  const toggle = props.commands.get('toggleToolbar')
  const commands = toggle ? new Map(props.commands).set('toggleToolbar', { ...toggle, enabled: true, run: () => setCollapsed(!collapsed) }) : props.commands
  const menus = pruneMenus(props.menus, commands)
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented) return
    const command = findByShortcut(commands.values(), event)
    if (!command?.enabled) return
    event.preventDefault()
    command.run()
  }
  return (
    <Box
      onKeyDown={onKeyDown}
      sx={{ display: 'flex', flexDirection: 'column', height: '100dvh', bgcolor: 'background.default', color: 'text.primary', overflow: 'hidden', position: 'relative' }}
    >
      <Box component="header" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, px: 2, pt: '11px', height: 68, flex: 'none' }}>
        <MarkLink src={props.mark} label={props.markLabel} href={props.homeHref} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <TitleBlock
            compact={phone}
            file={props.file}
            status={props.status}
            readOnly={props.readOnly}
            onRename={props.onRename}
            onToggleStar={props.onToggleStar}
            onMove={props.onMove}
          />
          <MenuBar menus={menus} commands={commands} />
        </Box>
        <HeaderActions
          compact={phone}
          user={props.user}
          showHistory={props.showHistory && props.onHistory !== undefined}
          extra={props.headerExtra}
          onHistory={props.onHistory}
          onComments={props.onComments}
          onShare={props.onShare}
          onCopyLink={props.onCopyLink}
        />
      </Box>
      {collapsed ? (
        <Tooltip title={t('office.toolbar.expand')}>
          <IconButton
            aria-label={t('office.toolbar.expand')}
            onClick={() => setCollapsed(false)}
            sx={{ position: 'absolute', top: 50, right: 24, width: 32, height: 32, p: 0, bgcolor: 'surfaceContainer', zIndex: 1 }}
          >
            <OfficeIcon name="keyboard_arrow_up" size={22} sx={{ transform: 'rotate(180deg)' }} />
          </IconButton>
        </Tooltip>
      ) : (
        <Toolbar items={props.toolbar} menus={menus} commands={commands} mode={props.mode} onModeChange={props.onModeChange} onCollapse={() => setCollapsed(true)} />
      )}
      <Box component="main" sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', }}>
        {props.children}
      </Box>
    </Box>
  )
}
