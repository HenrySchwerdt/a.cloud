export const tokens = {
  radius: { control: 6, surface: 6, field: 6, chip: 4, dialog: 8, menu: 8 },
  density: { badge: 20, chip: 22, dense: 28, control: 32, toolbar: 32, field: 32, row: 36, touch: 44 },
  icon: { control: 18, small: 16 },
  elevation: { surface: 5 },
  motion: { open: 120, close: 80, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
  space: { surfacePadding: 4, itemInset: 8, gap: 8 },
  layout: { topbar: 44, sidebar: 224, panel: 360, bottomNav: 56, pageMax: 1200, pagePad: 24, pageWide: 1600 },
} as const
