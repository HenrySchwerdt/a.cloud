import { AlignCenterIcon, AlignJustifyIcon, AlignLeftIcon, AlignRightIcon, BoldIcon, IndentDecreaseIcon, IndentIncreaseIcon, ItalicIcon, ListIcon, ListOrderedIcon, Redo2Icon, SearchIcon, StrikethroughIcon, Undo2Icon, UnderlineIcon } from 'lucide-react'
import { DIVIDER, type EditorAdapter } from '@/ui/editor/adapter'
import { FindReplacePanel } from './FindReplacePanel'
import { ICONS } from './icons'
import { Ruler } from './Ruler'
import { checked } from './state'
import { StylesControls } from './StylesControls'

export const documentAdapter: EditorAdapter = {
  kind: 'document',
  queries: { format: 'format.state', inspect: 'styles.inspect', section: 'layout.section', styles: 'styles.list' },
  tabs: ['Home', 'Insert', 'Layout', 'References', 'Review', 'View'],
  tools: [
    { id: 'edit.undo', icon: Undo2Icon },
    { id: 'edit.redo', icon: Redo2Icon },
    { id: 'edit.findReplace', icon: SearchIcon },
    DIVIDER,
    { id: 'format.bold', icon: BoldIcon },
    { id: 'format.italic', icon: ItalicIcon },
    { id: 'format.underline', icon: UnderlineIcon },
    { id: 'format.strikethrough', icon: StrikethroughIcon },
    DIVIDER,
    { id: 'para.alignLeft', icon: AlignLeftIcon },
    { id: 'para.alignCenter', icon: AlignCenterIcon },
    { id: 'para.alignRight', icon: AlignRightIcon },
    { id: 'para.justify', icon: AlignJustifyIcon },
    DIVIDER,
    { id: 'para.bullets', icon: ListIcon },
    { id: 'para.numbering', icon: ListOrderedIcon },
    { id: 'para.outdent', icon: IndentDecreaseIcon },
    { id: 'para.indent', icon: IndentIncreaseIcon },
  ],
  icons: ICONS,
  zoom: { min: 0.25, max: 3, steps: [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3], initial: 1, phone: 0.5 },
  checked,
  panelCommands: { 'edit.findReplace': 'replace', 'edit.find': 'find', 'edit.advancedFind': 'find' },
  context: ['format.bold', 'format.italic', 'format.underline', 'edit.findReplace'],
  Header: Ruler,
  ToolbarExtra: StylesControls,
  Panel: FindReplacePanel,
}
