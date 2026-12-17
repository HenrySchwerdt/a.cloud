import { SEP, cmd, cmds, custom, sub, subi } from '../shell/menuNodes'
import type { MenuSpec } from '../shell/types'

export const SLIDES_MENUS: readonly MenuSpec[] = [
  { id: 'file', label: 'office.menu.file', entries: [cmd('makeCopy'), SEP, cmd('share'), cmd('download'), SEP, cmd('rename'), cmd('move'), SEP, cmd('history'), SEP, cmd('print')] },
  { id: 'edit', label: 'office.menu.edit', entries: [...cmds('undo', 'redo'), SEP, ...cmds('cut', 'copy', 'paste', 'duplicateShape', 'delete'), SEP, cmd('selectAll')] },
  { id: 'view', label: 'office.menu.view', entries: [...cmds('present', 'presentCurrent'), SEP, cmd('snapGrid'), cmd('viewSorter'), cmd('fullscreen'), sub('office.cmd.zoom', ...cmds('zoomIn', 'zoomOut'))] },
  { id: 'insert', label: 'office.menu.insert', entries: [...cmds('newSlide', 'textBox', 'image'), subi('office.cmd.table', 'table_chart', custom('tableGrid')), cmd('link'), sub('slides.menu.shape', ...cmds('shapeRect', 'shapeRound', 'shapeEllipse', 'shapeLine', 'shapeArrow'))] },
  {
    id: 'slide',
    label: 'slides.menu.slide',
    entries: [...cmds('newSlide', 'duplicateSlide', 'deleteSlide', 'hideSlide'), SEP, sub('slides.cmd.layout', ...cmds('layoutTitle', 'layoutContent', 'layoutTwo', 'layoutBlank')), cmd('background')],
  },
  {
    id: 'format',
    label: 'office.menu.format',
    entries: [sub('office.cmd.text', ...cmds('bold', 'italic', 'underline')), sub('office.cmd.halign', ...cmds('alignLeft', 'alignCenter', 'alignRight')), cmd('slideBullets'), SEP, sub('slides.menu.arrange', ...cmds('bringFront', 'bringForward', 'sendBackward', 'sendBack')), sub('slides.menu.align', ...cmds('shapeLeft', 'shapeCenter', 'shapeRight', 'shapeTop', 'shapeMiddle', 'shapeBottom', 'distributeH', 'distributeV')), cmd('shadow')],
  },
  { id: 'help', label: 'office.menu.help', entries: [cmd('shortcuts')] },
]
