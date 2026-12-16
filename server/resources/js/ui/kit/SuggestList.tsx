import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Paper from '@mui/material/Paper'
import Popper from '@mui/material/Popper'
import Typography from '@mui/material/Typography'
import { Icon, glyph, type IconName } from '../Icon'
import type { ReactElement } from 'react'
import { tokens } from '../theme/tokens'
import type { Rect } from './FloatingBar'

export type Suggestion = { id: string; label: string; description?: string; icon?: IconName | ReactElement; trailing?: ReactNode; group?: string }

type Props = {
  open: boolean
  rect: Rect | null
  label: string
  items: readonly Suggestion[]
  active: number
  emptyText: string
  onPick: (index: number) => void
  onHover?: (index: number) => void
}

export function SuggestList({ open, rect, label, items, active, emptyText, onPick, onHover }: Props) {
  const anchor = rect
    ? { getBoundingClientRect: () => ({ ...rect, x: rect.left, y: rect.top, right: rect.left + rect.width, bottom: rect.top + rect.height, toJSON: () => rect }) }
    : null
  return (
    <Popper open={open && anchor !== null} anchorEl={anchor} placement="bottom-start" modifiers={[{ name: 'flip', enabled: true }, { name: 'preventOverflow', options: { padding: 8 } }, { name: 'offset', options: { offset: [0, 6] } }]} sx={{ zIndex: 'modal' }}>
      <Paper role="listbox" aria-label={label} elevation={tokens.elevation.surface} sx={{ width: 300, maxHeight: 340, overflowY: 'auto', borderRadius: `${tokens.radius.surface}px`, py: 0.5 }}>
        {items.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ px: 2, py: 1.5 }}>
            {emptyText}
          </Typography>
        ) : null}
        {items.map((item, index) => (
          <Box key={item.id}>
            {item.group && item.group !== items[index - 1]?.group ? (
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', px: 2, pt: 1, pb: 0.25 }}>
                {item.group}
              </Typography>
            ) : null}
            <ButtonBase
              role="option"
              aria-selected={index === active}
              tabIndex={-1}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => onHover?.(index)}
              onClick={() => onPick(index)}
              sx={{ display: 'flex', alignItems: 'center', gap: 1.5, width: '100%', justifyContent: 'flex-start', textAlign: 'left', px: 2, py: 0.75, bgcolor: index === active ? 'secondaryContainer.main' : 'transparent' }}
            >
              {item.icon ? <Box sx={{ display: 'flex', color: 'text.secondary' }}>{typeof item.icon === 'string' ? <Icon name={item.icon} size={20} /> : glyph(item.icon)}</Box> : null}
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography variant="body2" noWrap>
                  {item.label}
                </Typography>
                {item.description ? (
                  <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                    {item.description}
                  </Typography>
                ) : null}
              </Box>
              {item.trailing}
            </ButtonBase>
          </Box>
        ))}
      </Paper>
    </Popper>
  )
}
