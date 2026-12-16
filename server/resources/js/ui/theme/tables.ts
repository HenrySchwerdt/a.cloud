import type { Components, Theme } from '@mui/material/styles'
import { v } from './vars'

export const tables: Components<Theme> = {
  MuiTableRow: {
    styleOverrides: {
      root: {
        transition: 'background-color 200ms cubic-bezier(0.2, 0, 0, 1)',
        '&.MuiTableRow-hover:hover': { backgroundColor: v.hover },
        '&.Mui-selected, &.Mui-selected:hover': { backgroundColor: v.secondaryContainer },
        '&.Mui-selected .MuiTableCell-root': { borderTopColor: 'transparent' },
      },
    },
  },
  MuiTableCell: {
    styleOverrides: {
      root: { borderBottom: 0, borderTop: `1px solid ${v.divider}`, fontSize: '0.875rem', padding: '6px 16px' },
      head: { borderTop: 0, borderBottom: `1px solid ${v.divider}` },
    },
  },
  MuiTableSortLabel: {
    styleOverrides: { root: { '&.Mui-active': { color: v.text } } },
  },
}
