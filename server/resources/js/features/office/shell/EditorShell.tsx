import { useState, type KeyboardEvent, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import { ToolbarButton } from '@/ui/kit'
import type { CustomRenderers } from './menuEntries'
import { useT } from '@/i18n'
import { useIsPhone } from '@/ui/hooks/useMediaQuery'
import type { BoundCommand } from '../commands/types'
import { findByShortcut } from '../commands/shortcuts'
import { OfficeIcon } from '../icons/OfficeIcon'
import type { SaveStatus } from '../port/types'
import { pruneMenus } from './pruneMenu'
import { HeaderActions } from './HeaderActions'
import { MenuBar } from './MenuBar'
import type { IconName } from '@/ui/Icon'
import { MarkLink, TitleBlock } from './TitleBlock'
import { Toolbar } from './Toolbar'
import type { MenuSpec, ModeId, OfficeFileInfo, OfficeUser, ToolItem } from './types'

export type ShellProps = {
  file: OfficeFileInfo
  user: OfficeUser
  mark: IconName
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
  onToggleStar?: () => void
  onMove?: () => void
  onShare?: () => void
  custom?: CustomRenderers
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
      sx={{ display: 'flex', flexDirection: 'column', height: '100dvh', bgcolor: 'background.default', color: 'text.primary', overflow: 'hidden', position: 'relative', '@media print': { display: 'block', height: 'auto', overflow: 'visible' } }}
    >
      <Box component="header" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, px: 2, pt: '11px', height: 68, flex: 'none', '@media print': { display: 'none' } }}>
        <MarkLink icon={props.mark} label={props.markLabel} href={props.homeHref} />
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
          <MenuBar menus={menus} commands={commands} custom={props.custom} />
        </Box>
        <HeaderActions
          compact={phone}
          user={props.user}
          showHistory={props.showHistory && props.onHistory !== undefined}
          extra={props.headerExtra}
          onHistory={props.onHistory}
          onComments={props.onComments}
          onShare={props.onShare}
        />
      </Box>
      {collapsed ? (
        <Box sx={{ position: 'absolute', top: 50, right: 24, zIndex: 1, bgcolor: 'surfaceContainer', borderRadius: '50%', '@media print': { display: 'none' } }}>
          <ToolbarButton label={t('office.toolbar.expand')} icon={<OfficeIcon name="keyboard_arrow_up" size={22} sx={{ transform: 'rotate(180deg)' }} />} onClick={() => setCollapsed(false)} />
        </Box>
      ) : (
        <Toolbar items={props.toolbar} menus={menus} commands={commands} mode={props.mode} onModeChange={props.onModeChange} onCollapse={() => setCollapsed(true)} />
      )}
      <Box component="main" sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', '@media print': { display: 'block', height: 'auto' } }}>
        {props.children}
      </Box>
    </Box>
  )
}
