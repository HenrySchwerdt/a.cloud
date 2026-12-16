import Box from '@mui/material/Box'
import { Icon } from '@/ui/Icon'
import { Pressable } from '@/ui/kit'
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
    <Box sx={{ display: 'flex', alignItems: 'center', height: 38, flex: 'none', px: 1, gap: 0.5, bgcolor: '#f9fbfd', borderTop: '1px solid #e1e3e1', color: '#444746' }}>
      {writable && (
        <Pressable aria-label={t('office.sheet.tab.add')} onClick={onAdd} sx={{ width: 36, height: 36, borderRadius: '50%', '&:hover': { bgcolor: 'action.hover' } }}>
          <Icon icon={PlusIcon} size={22} />
        </Pressable>
      )}
      <Pressable aria-label={t('office.sheet.tab.all')} sx={{ width: 36, height: 36, borderRadius: '50%', '&:hover': { bgcolor: 'action.hover' } }}>
        <Icon icon={MenuIcon} size={22} />
      </Pressable>
      <Box role="tablist" sx={{ display: 'flex', alignItems: 'center', overflowX: 'auto', gap: 0.25, ml: 1 }}>
        {sheets.filter((sheet) => sheet.state === 'visible').map((sheet) => {
          const active = sheet.id === activeId
          return (
            <Pressable key={sheet.id} role="tab" aria-selected={active}
              onClick={() => { commitEdit(store); store.activate(sheet.id) }}
              sx={{ height: 36, px: 2, gap: 1, fontSize: 14, fontWeight: active ? 500 : 400, whiteSpace: 'nowrap', color: active ? '#0b57d0' : '#444746', bgcolor: active ? '#e1e9f8' : 'transparent', borderRadius: '4px 4px 0 0', borderBottom: sheet.tabColor ? `3px solid ${sheet.tabColor}` : undefined, '&:hover': { bgcolor: active ? '#e1e9f8' : 'action.hover' } }}>
              {sheet.name}
              {active && <Icon icon={ChevronDownIcon} size={20} />}
            </Pressable>
          )
        })}
      </Box>
    </Box>
  )
}
