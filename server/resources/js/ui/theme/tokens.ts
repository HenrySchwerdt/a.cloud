export const tokens = {
  radius: { control: 4, surface: 8, field: 8, chip: 8, dialog: 8 },
  density: { dense: 32, touch: 48, control: 36, toolbar: 40, row: 40, field: 40 },
  elevation: { surface: 2 },
  motion: { open: 140, close: 90, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
  space: { surfacePadding: 4, itemInset: 12, gap: 8 },
  layout: { topbar: 56, sidebar: 240, panel: 360, bottomNav: 56, pageMax: 1200, pagePad: 16, pageWide: 1600 },
} as const
