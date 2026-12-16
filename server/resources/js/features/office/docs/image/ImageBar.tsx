import Box from '@mui/material/Box'
import { useT } from '@/i18n'
import type { DocsEngine } from '../engine/DocsEngine'
import { setAlign } from '../commands/paragraph'
import { RovingContext, ToolItemView, type ToolItem } from '../sharedShell'
import type { UiAction } from '../uiState'
import type { Dispatch } from 'react'
import type { ImageLayout } from './layout'
import { deleteImage } from './imageOps'

type Props = { engine: DocsEngine; layout: ImageLayout; dispatch: Dispatch<UiAction> }

export function ImageBar({ engine, layout, dispatch }: Props) {
  const t = useT()
  const align = engine.getToolbar().align
  const items: ToolItem[] = [
    { kind: 'button', id: 'left', icon: 'format_align_left', label: t('office.cmd.alignLeft'), active: align === 'left', onPress: () => void engine.exec(setAlign('left')) },
    { kind: 'button', id: 'center', icon: 'format_align_center', label: t('office.cmd.alignCenter'), active: align === 'center', onPress: () => void engine.exec(setAlign('center')) },
    { kind: 'button', id: 'right', icon: 'format_align_right', label: t('office.cmd.alignRight'), active: align === 'right', onPress: () => void engine.exec(setAlign('right')) },
    { kind: 'divider', id: 'd' },
    { kind: 'button', id: 'alt', icon: 'comment', label: t('office.image.alt'), onPress: () => dispatch({ type: 'dialog', dialog: 'alt' }) },
    { kind: 'button', id: 'delete', icon: 'delete', label: t('office.image.delete'), onPress: () => void engine.exec(deleteImage()) },
  ]
  return (
    <RovingContext value={{ active: null, first: 'left' }}>
      <Box role="toolbar" aria-label={t('office.image.title')} sx={{ position: 'absolute', left: layout.left, top: layout.top - 52, display: 'flex', alignItems: 'center', p: 0.5, borderRadius: '20px', bgcolor: 'background.paper', boxShadow: 3, zIndex: 5 }}>
        {items.map((item) => (
          <ToolItemView key={item.id} item={item} />
        ))}
      </Box>
    </RovingContext>
  )
}
