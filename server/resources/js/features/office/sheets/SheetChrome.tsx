import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import IconButton from '@mui/material/IconButton'
import InputBase from '@mui/material/InputBase'
import Tooltip from '@mui/material/Tooltip'
import { useT } from '@/i18n'
import { OfficeIcon } from '../icons/OfficeIcon'

export const FORMULA_BAR_HEIGHT = 32

type FormulaBarProps = { reference: string; formula: string; onFormula: (value: string) => void }

export function FormulaBar({ reference, formula, onFormula }: FormulaBarProps) {
  const t = useT()
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', height: FORMULA_BAR_HEIGHT, flex: 'none', px: 0.5, color: 'text.primary' }}>
      <ButtonBase
        aria-label={t('office.sheet.nameBox')}
        aria-haspopup="listbox"
        sx={{ width: 104, height: 24, px: 1, borderRadius: '4px', justifyContent: 'space-between', fontSize: 14, letterSpacing: 0 }}
      >
        {reference}
        <OfficeIcon name="arrow_drop_down" size={20} sx={{ color: 'text.secondary' }} />
      </ButtonBase>
      <Box role="separator" aria-orientation="vertical" sx={{ width: '1px', height: 20, mx: 1, bgcolor: 'outlineVariant' }} />
      <Box component="span" aria-hidden sx={{ width: 32, textAlign: 'center', fontStyle: 'italic', fontFamily: 'Georgia, serif', color: 'text.secondary', fontSize: 16 }}>
        fx
      </Box>
      <InputBase
        value={formula}
        onChange={(event) => onFormula(event.target.value)}
        slotProps={{ input: { 'aria-label': t('office.sheet.formula') } }}
        sx={{ flex: 1, fontSize: 14, height: 24, px: 0.5 }}
      />
    </Box>
  )
}

type TabsProps = { names: readonly string[]; active: number; onSelect: (index: number) => void; onAdd: () => void }

export function SheetTabs({ names, active, onSelect, onAdd }: TabsProps) {
  const t = useT()
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', height: 40, flex: 'none', pl: '47px', pr: 1, gap: 0.5, borderTop: '1px solid', borderColor: 'outlineVariant', bgcolor: 'background.default' }}>
      <Tooltip title={t('office.sheet.tab.add')}>
        <IconButton aria-label={t('office.sheet.tab.add')} onClick={onAdd} sx={{ width: 36, height: 36, color: 'text.primary' }}>
          <OfficeIcon name="add" size={22} />
        </IconButton>
      </Tooltip>
      <Tooltip title={t('office.sheet.tab.all')}>
        <IconButton aria-label={t('office.sheet.tab.all')} sx={{ width: 36, height: 36, color: 'text.primary' }}>
          <OfficeIcon name="menu" size={22} />
        </IconButton>
      </Tooltip>
      <Box role="tablist" sx={{ display: 'flex', alignItems: 'center', ml: 1.5, minWidth: 0 }}>
        {names.map((name, index) => (
          <ButtonBase
            key={name}
            role="tab"
            aria-selected={index === active}
            onClick={() => onSelect(index)}
            sx={{
              height: 40,
              px: 1.5,
              gap: 0.5,
              fontSize: 14,
              fontWeight: index === active ? 500 : 400,
              letterSpacing: 0,
              color: index === active ? 'primary.main' : 'text.secondary',
              bgcolor: index === active ? 'primaryContainer.main' : undefined,
              '&:hover': { bgcolor: index === active ? 'primaryContainer.main' : 'action.hover' },
            }}
          >
            {name}
            {index === active ? <OfficeIcon name="arrow_drop_down" size={20} /> : null}
          </ButtonBase>
        ))}
      </Box>
    </Box>
  )
}
