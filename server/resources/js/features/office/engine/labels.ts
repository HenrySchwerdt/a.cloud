import type { EditorLabels } from '@/ui/editor/labels'

export const EDITOR_LABELS: EditorLabels = {
  menus: 'Menus',
  formatting: 'Formatting',
  paletteTitle: 'Commands',
  palettePlaceholder: 'Search commands',
  paletteEmpty: 'No command found',
  paletteOpen: 'Commands',
  zoom: 'Zoom',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  pageOf: (page, total) => `Page ${page} of ${total}`,
  words: (count) => `${count} ${count === 1 ? 'word' : 'words'}`,
  context: 'Document',
  save: 'Save',
}

export const SHEET_LABELS: EditorLabels = {
  ...EDITOR_LABELS,
  pageOf: (sheet, total) => `Sheet ${sheet} of ${total}`,
  words: () => '',
  context: 'Spreadsheet',
}
