export type EditorLabels = {
  menus: string
  formatting: string
  paletteTitle: string
  palettePlaceholder: string
  paletteEmpty: string
  paletteOpen: string
  zoom: string
  zoomIn: string
  zoomOut: string
  pageOf: (page: number, total: number) => string
  words: (count: number) => string
  context: string
  save: string
}
