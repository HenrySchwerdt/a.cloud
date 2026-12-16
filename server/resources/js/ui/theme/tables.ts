import type { Components, Theme } from '@mui/material/styles'
import { tokens } from './tokens'
import { v } from './vars'

export const tables: Components<Theme> = {
  MuiTableRow: {
    styleOverrides: {
      root: {
        height: tokens.density.row,
        transition: 'background-color 120ms cubic-bezier(0.2, 0, 0, 1)',
        '&.MuiTableRow-hover:hover': { backgroundColor: v.hover },
        '&.Mui-selected, &.Mui-selected:hover': { backgroundColor: v.primaryContainer },
        '&.Mui-selected .MuiTableCell-root': { borderTopColor: 'transparent' },
      },
      head: { height: tokens.density.control },
    },
  },
  MuiTableCell: {
    styleOverrides: {
      root: { borderBottom: 0, borderTop: `1px solid ${v.divider}`, fontSize: '0.8125rem', lineHeight: '20px', padding: '0 12px' },
      head: { borderTop: 0, borderBottom: `1px solid ${v.divider}`, fontSize: '0.75rem', fontWeight: 500, color: v.textVariant },
      sizeSmall: { padding: '0 8px' },
      paddingCheckbox: { padding: '0 4px' },
    },
  },
  MuiTableSortLabel: {
    styleOverrides: { root: { '&.Mui-active': { color: v.text } } },
  },
}
