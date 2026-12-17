import type { CommandHandlers } from '../commands/types'
import * as actions from './engine/actions'
import * as arrange from './engine/arrangeActions'
import type { SlidesStore } from './engine/SlidesStore'
import type { SlidesModel } from './model'

export type SlideDialogs = { link: () => void; pickImage: () => void; present: (from: number) => void; background: () => void }

const ROLES: Record<string, RegExp> = {
  layoutTitle: /^title slide|^titel/i,
  layoutContent: /title and content|titel und inhalt/i,
  layoutTwo: /two content|two column|zwei/i,
  layoutBlank: /^blank|^leer/i,
}

export function layoutFor(model: SlidesModel, role: string): string | undefined {
  const test = ROLES[role]
  return test ? model.layouts.find((layout) => test.test(layout.name))?.id : undefined
}

export function slideHandlers(store: SlidesStore, dialogs: SlideDialogs, labels: Record<string, string>): CommandHandlers {
  const state = store.getState()
  const handlers: Record<string, () => void> = {
    present: () => dialogs.present(0),
    presentCurrent: () => dialogs.present(state.model.slides.findIndex((slide) => slide.id === state.currentId)),
    copy: () => actions.copySelection(store),
    selectAll: () => actions.selectAll(store),
    snapGrid: () => store.set({ grid: !state.grid }),
    viewSorter: () => arrange.toggleSorter(store),
    bold: () => actions.formatStyle(store, 'bold'),
    italic: () => actions.formatStyle(store, 'italic'),
    underline: () => actions.formatStyle(store, 'underline'),
    alignLeft: () => actions.formatAlign(store, 'left'),
    alignCenter: () => actions.formatAlign(store, 'center'),
    alignRight: () => actions.formatAlign(store, 'right'),
  }
  if (!state.writable) return handlers
  const shape = (tool: Parameters<typeof actions.addShapeOf>[1], key: string) => () => actions.addShapeOf(store, tool, labels[key] ?? key)
  Object.assign(handlers, {
    undo: () => store.undo(),
    redo: () => store.redo(),
    cut: () => actions.cutSelection(store),
    paste: () => actions.pasteClipboard(store),
    delete: () => actions.deleteSelection(store),
    duplicateShape: () => actions.duplicateSelection(store),
    newSlide: () => actions.insertSlideAfter(store, null),
    duplicateSlide: () => actions.duplicateCurrent(store),
    deleteSlide: () => actions.deleteCurrent(store),
    hideSlide: () => actions.hideCurrent(store),
    background: dialogs.background,
    image: dialogs.pickImage,
    link: dialogs.link,
    textBox: shape('textBox', 'textBox'),
    shapeRect: shape('rect', 'rect'),
    shapeRound: shape('roundRect', 'roundRect'),
    shapeEllipse: shape('ellipse', 'ellipse'),
    shapeLine: shape('line', 'line'),
    shapeArrow: shape('arrow', 'arrow'),
    slideBullets: () => actions.formatBullets(store),
    shadow: () => arrange.shadowSelection(store),
    shapeLeft: () => arrange.alignSelection(store, 'left'),
    shapeCenter: () => arrange.alignSelection(store, 'center'),
    shapeRight: () => arrange.alignSelection(store, 'right'),
    shapeTop: () => arrange.alignSelection(store, 'top'),
    shapeMiddle: () => arrange.alignSelection(store, 'middle'),
    shapeBottom: () => arrange.alignSelection(store, 'bottom'),
    distributeH: () => arrange.distributeSelection(store, 'horizontal'),
    distributeV: () => arrange.distributeSelection(store, 'vertical'),
    bringFront: () => actions.stack(store, 'front'),
    sendBack: () => actions.stack(store, 'back'),
    bringForward: () => actions.stack(store, 'forward'),
    sendBackward: () => actions.stack(store, 'backward'),
  })
  for (const role of Object.keys(ROLES)) {
    const id = layoutFor(state.model, role)
    if (id) handlers[role] = () => actions.changeLayout(store, id)
  }
  return handlers
}
