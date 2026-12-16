import { IconButton } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { RowButton } from '@/ui/kit'
import { cn } from '@/ui/shadcn/utils'
import { useT } from '@/i18n'
import type { SheetStore } from '../engine/SheetStore'
import { commitEdit } from '../engine/editing'
import { useSheet } from './useSheet'
import { ChevronDownIcon, MenuIcon, PlusIcon } from 'lucide-react'

type Props = { store: SheetStore; onAdd: () => void }

export function SheetTabs({ store, onAdd }: Props) {
  const t = useT()
  const sheets = useSheet(store, (state) => state.sheets)
  const activeId = useSheet(store, (state) => state.activeId)
  const writable = useSheet(store, (state) => state.writable)
  return (
    <div className="flex h-row flex-none items-center gap-1 border-t border-border bg-sidebar px-2 text-muted-foreground">
      {writable && <IconButton icon={PlusIcon} label={t('office.sheet.tab.add')} small onClick={onAdd} />}
      <IconButton icon={MenuIcon} label={t('office.sheet.tab.all')} small />
      <div role="tablist" className="ml-2 flex items-center gap-0.5 overflow-x-auto">
        {sheets.filter((sheet) => sheet.state === 'visible').map((sheet) => {
          const active = sheet.id === activeId
          return (
            <RowButton key={sheet.id} role="tab" aria-selected={active}
              onClick={() => { commitEdit(store); store.activate(sheet.id) }}
              className={cn('min-h-dense h-dense w-auto gap-1 px-3 whitespace-nowrap', active && 'bg-selected font-medium text-selected-foreground', sheet.tabColor && 'border-b-2')}
              style={sheet.tabColor ? { borderBottomColor: sheet.tabColor } : undefined}>
              {sheet.name}
              {active && <Icon icon={ChevronDownIcon} size={14} />}
            </RowButton>
          )
        })}
      </div>
    </div>
  )
}
