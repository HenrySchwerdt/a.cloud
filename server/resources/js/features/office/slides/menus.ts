import { SEP, cmd, cmds, sub } from '../shell/menuNodes'
import type { MenuSpec } from '../shell/types'

export const SLIDES_MENUS: readonly MenuSpec[] = [
  { id: 'file', label: 'office.menu.file', entries: [cmd('new'), cmd('makeCopy'), SEP, cmd('share'), cmd('download'), SEP, cmd('rename'), cmd('move'), cmd('trash'), SEP, cmd('history'), SEP, cmd('print')] },
  { id: 'edit', label: 'office.menu.edit', entries: [...cmds('undo', 'redo'), SEP, ...cmds('cut', 'copy', 'paste', 'pastePlain', 'delete'), SEP, cmd('selectAll'), SEP, cmd('find')] },
  { id: 'view', label: 'office.menu.view', entries: [...cmds('present', 'notes', 'filmstrip'), SEP, cmd('fullscreen'), sub('office.cmd.zoom', ...cmds('zoomIn', 'zoomOut', 'zoomFit'))] },
  { id: 'insert', label: 'office.menu.insert', entries: [...cmds('image', 'textbox', 'shape', 'line', 'table'), SEP, ...cmds('link', 'comment'), SEP, cmd('slideNew')] },
  {
    id: 'format',
    label: 'office.menu.format',
    entries: [sub('office.cmd.text', ...cmds('bold', 'italic', 'underline', 'strike')), sub('office.cmd.align', ...cmds('alignLeft', 'alignCenter', 'alignRight', 'alignJustify')), SEP, cmd('clearFormat')],
  },
  { id: 'slide', label: 'office.menu.slide', entries: [...cmds('slideNew', 'slideDuplicate', 'slideDelete'), SEP, ...cmds('slideUp', 'slideDown'), SEP, ...cmds('slideBackground', 'slideLayout', 'slideTheme', 'slideTransition')] },
  { id: 'arrange', label: 'office.menu.arrange', entries: [sub('office.cmd.order', ...cmds('bringFront', 'bringForward', 'sendBackward', 'sendBack')), cmd('rotateRight')] },
  { id: 'tools', label: 'office.menu.tools', entries: [cmd('spelling')] },
  { id: 'help', label: 'office.menu.help', entries: [cmd('shortcuts')] },
]
