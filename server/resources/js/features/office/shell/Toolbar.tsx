import { useRef, useState } from 'react'
import { ToolbarDivider } from '@/ui/ToolbarDivider'
import { Surface, ToolbarButton } from '@/ui/kit'
import type { FocusEvent, KeyboardEvent } from 'react'
import { useT } from '@/i18n'
import { useElementSize } from '@/ui/hooks/useElementSize'
import type { BoundCommand } from '../commands/types'
import { OfficeIcon } from '../icons/OfficeIcon'
import { CommandSearch } from './CommandSearch'
import { ModeSwitch } from './ModeSwitch'
import { fitToolbar } from './toolbarFit'
import { RovingContext } from './RovingContext'
import { ToolItemView } from './ToolItems'
import { isTextField, nextStop, rovingOwner, ROVING_ATTRIBUTE } from './roving'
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
  const [active, setActive] = useState<string | null>(null)
  const { shown, hidden } = fitToolbar(visibleIn(items, mode), width, MORE_WIDTH)
  const firstId = shown.find((item) => item.kind !== 'divider' && !('disabled' in item && item.disabled))?.id ?? null
  const onFocus = (event: FocusEvent<HTMLElement>) => {
    const owner = rovingOwner(event.target)
    if (owner) setActive(owner.getAttribute(ROVING_ATTRIBUTE))
  }
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key) || isTextField(event.target)) return
    const target = nextStop(event.currentTarget, rovingOwner(event.target), event.key)
    if (!target) return
    event.preventDefault()
    target.focus()
  }
  return (
    <RovingContext value={{ active, first: firstId }}>
      <div
        onFocus={onFocus}
        onKeyDown={onKeyDown}
        role="toolbar"
        aria-label={t('office.toolbar')}
        className="flex h-toolbar flex-none items-center gap-1 border-b border-border bg-background px-3 sm:px-6 pointer-coarse:h-12 print:hidden"
      >
        <CommandSearch menus={menus} commands={commands} />
        <div ref={area} className="flex min-w-0 flex-1 items-center overflow-hidden pl-1">
          {shown.map((item) => (
            <ToolItemView key={item.id} item={item} />
          ))}
          {hidden.length > 0 ? <ToolbarButton data-roving="more" tabIndex={active === 'more' ? 0 : -1} icon={<OfficeIcon name="more_vert" size={18} />} label={t('office.toolbar.more')} aria-haspopup="true" onClick={(event) => setMore(event.currentTarget)} /> : null}
        </div>
        <Surface open={more !== null && hidden.length > 0} anchor={more} onClose={() => setMore(null)} placement="bottom-end" padding={4} label={t('office.toolbar.more')} restoreFocus={false}>
          <div className="flex flex-wrap items-center">
            {hidden.map((item) => (
              <ToolItemView key={item.id} item={item} />
            ))}
          </div>
        </Surface>
        <ModeSwitch mode={mode} onChange={onModeChange} />
        <ToolbarDivider className="mx-1" />
        <ToolbarButton data-roving="collapse" tabIndex={active === 'collapse' ? 0 : -1} icon={<OfficeIcon name="keyboard_arrow_up" size={18} />} label={t('office.toolbar.collapse')} onClick={onCollapse} />
      </div>
    </RovingContext>
  )
}
