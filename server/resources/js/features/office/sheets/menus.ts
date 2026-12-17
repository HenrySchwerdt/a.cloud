import { SEP, cmd, cmds, sub } from '../shell/menuNodes'
import type { MenuSpec } from '../shell/types'

export const SHEETS_MENUS: readonly MenuSpec[] = [
  { id: 'file', label: 'office.menu.file', entries: [cmd('new'), cmd('makeCopy'), SEP, cmd('share'), cmd('download'), SEP, cmd('rename'), cmd('move'), cmd('trash'), SEP, cmd('history'), SEP, cmd('print')] },
  { id: 'edit', label: 'office.menu.edit', entries: [...cmds('undo', 'redo'), SEP, ...cmds('cut', 'copy', 'paste', 'pastePlain', 'delete'), SEP, cmd('selectAll'), SEP, cmd('find')] },
  {
    id: 'view',
    label: 'office.menu.view',
    entries: [sub('office.cmd.freeze', ...cmds('freezeNone', 'freezeRow', 'freezeCol')), SEP, ...cmds('gridlines', 'formulaBar'), SEP, cmd('fullscreen'), sub('office.cmd.zoom', ...cmds('zoomIn', 'zoomOut'))],
  },
  { id: 'insert', label: 'office.menu.insert', entries: [...cmds('rowAbove', 'rowBelow', 'colLeft', 'colRight'), SEP, ...cmds('chart', 'chartLine', 'image', 'link', 'comment'), SEP, cmd('newSheet')] },
  {
    id: 'format',
    label: 'office.menu.format',
    entries: [
      sub('office.cmd.text', ...cmds('bold', 'italic', 'underline', 'strike')),
      sub('office.cmd.formatAs', ...cmds('currency', 'percent', 'decimalLess', 'decimalMore')),
      sub('office.cmd.halign', ...cmds('alignLeft', 'alignCenter', 'alignRight')),
      cmd('wrap'),
      SEP,
      ...cmds('merge', 'unmerge'),
      cmd('borders'),
      cmd('conditional'),
      SEP,
      cmd('clearFormat'),
    ],
  },
  { id: 'data', label: 'office.menu.data', entries: [...cmds('sortAsc', 'sortDesc'), SEP, cmd('filter'), cmd('dataValidation'), SEP, ...cmds('rowDelete', 'colDelete')] },
  { id: 'tools', label: 'office.menu.tools', entries: [cmd('spelling')] },
  { id: 'help', label: 'office.menu.help', entries: [cmd('shortcuts')] },
]
