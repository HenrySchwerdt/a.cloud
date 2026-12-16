import { SEP, cmd, cmds, sub } from '../shell/menuNodes'
import type { MenuSpec } from '../shell/types'

export const DOCS_MENUS: readonly MenuSpec[] = [
  { id: 'file', label: 'office.menu.file', entries: [cmd('new'), cmd('makeCopy'), SEP, cmd('save'), cmd('share'), cmd('download'), SEP, cmd('rename'), cmd('move'), cmd('trash'), SEP, cmd('history'), SEP, cmd('pageSetup'), cmd('print')] },
  { id: 'edit', label: 'office.menu.edit', entries: [...cmds('undo', 'redo'), SEP, ...cmds('cut', 'copy', 'paste', 'pastePlain', 'delete'), SEP, cmd('selectAll'), SEP, cmd('find'), cmd('findReplace')] },
  { id: 'view', label: 'office.menu.view', entries: [...cmds('rulers', 'outline'), SEP, cmd('fullscreen'), sub('office.cmd.zoom', ...cmds('zoomIn', 'zoomOut', 'zoomFit'))] },
  { id: 'insert', label: 'office.menu.insert', entries: [...cmds('image', 'table', 'rule', 'link', 'pageBreak'), SEP, cmd('comment')] },
  {
    id: 'format',
    label: 'office.menu.format',
    entries: [
      sub('office.cmd.text', ...cmds('bold', 'italic', 'underline', 'strike', 'superscript', 'subscript')),
      sub('office.cmd.paragraphStyle', ...cmds('styleNormal', 'styleTitle', 'styleSubtitle', 'styleH1', 'styleH2', 'styleH3')),
      sub('office.cmd.align', ...cmds('alignLeft', 'alignCenter', 'alignRight', 'alignJustify'), SEP, ...cmds('indentMore', 'indentLess')),
      sub('office.cmd.lineSpacing', ...cmds('spacingSingle', 'spacing115', 'spacing15', 'spacingDouble')),
      sub('office.cmd.lists', ...cmds('bullets', 'numbering', 'checklist')),
      sub('office.cmd.tableMenu', ...cmds('tRowAbove', 'tRowBelow', 'tColLeft', 'tColRight'), SEP, ...cmds('tRowDelete', 'tColDelete', 'tDelete'), SEP, ...cmds('tMerge', 'tSplit')),
      SEP,
      cmd('clearFormat'),
    ],
  },
  { id: 'tools', label: 'office.menu.tools', entries: cmds('wordCount') },
  { id: 'help', label: 'office.menu.help', entries: [cmd('shortcuts')] },
]
