import { useState, type KeyboardEvent, type ReactNode } from 'react'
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
import type { LucideIcon } from '@/ui/Icon'
import { MarkLink, TitleBlock } from './TitleBlock'
import { useMenuBarKeys } from '@/ui/hooks/menuBarKeys'
import { useRunWhen } from '@/ui/hooks/useRunWhen'
import { ShortcutsDialog } from './ShortcutsDialog'
import { Toolbar } from './Toolbar'
import type { MenuSpec, ModeId, OfficeFileInfo, OfficeUser, ToolItem } from './types'

export type ShellProps = {
  file: OfficeFileInfo
  user: OfficeUser
  mark: LucideIcon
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
  const [help, setHelp] = useState(false)
  useMenuBarKeys()
  useRunWhen(phone, () => (props.mode === 'edit' ? props.onModeChange('view') : undefined))
  const toggle = props.commands.get('toggleToolbar')
  const withToggle = toggle ? new Map(props.commands).set('toggleToolbar', { ...toggle, enabled: true, run: () => setCollapsed(!collapsed) }) : props.commands
  const shortcuts = withToggle.get('shortcuts')
  const commands = shortcuts ? new Map(withToggle).set('shortcuts', { ...shortcuts, visible: true, enabled: true, run: () => setHelp(true) }) : withToggle
  const menus = pruneMenus(props.menus, commands)
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented) return
    const command = findByShortcut(commands.values(), event)
    if (!command?.enabled) return
    event.preventDefault()
    command.run()
  }
  return (
    <div onKeyDown={onKeyDown} className="relative flex h-dvh flex-col overflow-hidden bg-background text-foreground print:block print:h-auto print:overflow-visible">
      <header className="flex flex-none items-start gap-2 px-3 py-2 sm:px-6 print:hidden">
        <MarkLink icon={props.mark} label={props.markLabel} href={props.homeHref} />
        <div className="min-w-0 flex-1">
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
        </div>
        <HeaderActions
          compact={phone}
          user={props.user}
          showHistory={props.showHistory && props.onHistory !== undefined}
          extra={props.headerExtra}
          onHistory={props.onHistory}
          onComments={props.onComments}
          onShare={props.onShare}
        />
      </header>
      {collapsed ? (
        <div className="absolute top-14 right-4 z-10 rounded-md border border-border bg-background shadow-xs print:hidden">
          <ToolbarButton label={t('office.toolbar.expand')} icon={<OfficeIcon name="keyboard_arrow_down" size={18} />} onClick={() => setCollapsed(false)} />
        </div>
      ) : (
        <Toolbar items={props.toolbar} menus={menus} commands={commands} mode={props.mode} onModeChange={props.onModeChange} onCollapse={() => setCollapsed(true)} />
      )}
      {help ? <ShortcutsDialog commands={commands} kind={props.file.kind} onClose={() => setHelp(false)} /> : null}
      <main className="flex min-h-0 flex-1 flex-col print:block print:h-auto">{props.children}</main>
    </div>
  )
}
