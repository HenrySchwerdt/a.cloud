import { useState } from 'react'
import Box from '@mui/material/Box'
import { useT } from '@/i18n'
import { ColorPicker, Surface, ToolbarButton } from '@/ui/kit'
import { OfficeIcon } from '../icons/OfficeIcon'
import { useRovingProps } from './RovingContext'
import type { ToolItem } from './types'

type Item = Extract<ToolItem, { kind: 'color' }>

export function ColorTool({ item }: { item: Item }) {
  const t = useT()
  const roving = useRovingProps(item.id)
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const pick = (color: string | null) => {
    setAnchor(null)
    item.onPick(color)
  }
  return (
    <>
      <ToolbarButton
        {...roving}
        label={item.label}
        menu
        width={46}
        aria-haspopup="true"
        icon={
          <Box sx={{ position: 'relative', display: 'flex' }}>
            <OfficeIcon name={item.icon} size={20} />
            <Box sx={{ position: 'absolute', left: 2, right: 2, bottom: -1, height: 4, bgcolor: item.value ?? 'transparent', border: item.value ? undefined : '1px solid', borderColor: 'outlineVariant' }} />
          </Box>
        }
        onClick={(event) => setAnchor(event.currentTarget)}
      />
      <Surface open={anchor !== null} anchor={anchor} onClose={() => setAnchor(null)} label={item.label} restoreFocus={false}>
        <ColorPicker
          value={item.value}
          documentColors={anchor ? item.documentColors?.() : undefined}
          resetLabel={item.resetLabel}
          documentLabel={t('office.color.document')}
          customLabel={t('office.color.custom')}
          addLabel={t('office.color.add')}
          onPick={pick}
        />
      </Surface>
    </>
  )
}
