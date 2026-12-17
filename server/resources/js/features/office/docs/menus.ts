import { SEP, cmd, cmds, custom, subi } from '../shell/menuNodes'
import type { MenuSpec } from '../shell/types'

export const DOCS_MENUS: readonly MenuSpec[] = [
  { id: 'file', label: 'office.menu.file', entries: [cmd('new'), cmd('makeCopy'), SEP, cmd('save'), cmd('share'), cmd('download'), SEP, cmd('rename'), cmd('move'), cmd('trash'), SEP, cmd('history'), SEP, cmd('pageSetup'), cmd('print')] },
  { id: 'edit', label: 'office.menu.edit', entries: [...cmds('undo', 'redo'), SEP, ...cmds('cut', 'copy', 'paste', 'pastePlain'), SEP, cmd('selectAll'), SEP, cmd('find'), cmd('findReplace')] },
  { id: 'view', label: 'office.menu.view', entries: [...cmds('rulers', 'outline', 'comments'), SEP, cmd('fullscreen'), subi('office.cmd.zoom', 'zoom_in', ...cmds('zoomIn', 'zoomOut', 'zoomFit'))] },
  { id: 'insert', label: 'office.menu.insert', entries: [cmd('image'), subi('office.cmd.table', 'table_chart', custom('tableGrid')), ...cmds('rule', 'link', 'pageBreak'), SEP, ...cmds('header', 'footer', 'pageNumber'), SEP, ...cmds('insertDate', 'symbols'), SEP, cmd('comment')] },
  {
    id: 'format',
    label: 'office.menu.format',
    entries: [
      subi('office.cmd.text', 'format_size', ...cmds('bold', 'italic', 'underline', 'strike', 'superscript', 'subscript')),
      subi('office.cmd.paragraphStyle', 'title', ...cmds('styleNormal', 'styleTitle', 'styleSubtitle', 'styleH1', 'styleH2', 'styleH3')),
      subi('office.cmd.align', 'format_align_left', ...cmds('alignLeft', 'alignCenter', 'alignRight', 'alignJustify'), SEP, ...cmds('indentMore', 'indentLess')),
      subi('office.cmd.lineSpacing', 'format_line_spacing', ...cmds('spacingSingle', 'spacing115', 'spacing15', 'spacingDouble')),
      subi('office.cmd.lists', 'format_list_bulleted', ...cmds('bullets', 'numbering', 'checklist')),
      subi('office.cmd.tableMenu', 'table_chart', ...cmds('tRowAbove', 'tRowBelow', 'tColLeft', 'tColRight'), SEP, ...cmds('tRowDelete', 'tColDelete', 'tDelete'), SEP, ...cmds('tMerge', 'tSplit')),
      SEP,
      cmd('clearFormat'),
    ],
  },
  { id: 'tools', label: 'office.menu.tools', entries: cmds('wordCount') },
  { id: 'help', label: 'office.menu.help', entries: [cmd('shortcuts')] },
]
