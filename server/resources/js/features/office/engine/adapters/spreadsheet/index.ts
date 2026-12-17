import { AlignCenterIcon, AlignLeftIcon, AlignRightIcon, BoldIcon, ItalicIcon, MergeIcon, PercentIcon, Redo2Icon, StrikethroughIcon, Undo2Icon, UnderlineIcon, WrapTextIcon } from 'lucide-react'
import { DIVIDER, type EditorAdapter } from '@/ui/editor/adapter'
import { FormulaBar } from './FormulaBar'
import { GridCanvas } from './GridCanvas'
import { ICONS } from './icons'
import { NumberFormat } from './NumberFormat'
import { checked } from './state'

export const spreadsheetAdapter: EditorAdapter = {
  kind: 'spreadsheet',
  queries: { cell: 'cell.get' },
  tabs: ['Edit', 'Home', 'Insert', 'Formulas', 'Data', 'Review', 'View'],
  tools: [
    { id: 'edit.undo', icon: Undo2Icon },
    { id: 'edit.redo', icon: Redo2Icon },
    DIVIDER,
    { id: 'home.bold', icon: BoldIcon },
    { id: 'home.italic', icon: ItalicIcon },
    { id: 'home.underline', icon: UnderlineIcon },
    { id: 'home.strikethrough', icon: StrikethroughIcon },
    DIVIDER,
    { id: 'home.alignLeft', icon: AlignLeftIcon },
    { id: 'home.alignCenter', icon: AlignCenterIcon },
    { id: 'home.alignRight', icon: AlignRightIcon },
    { id: 'home.wrapText', icon: WrapTextIcon },
    { id: 'home.mergeCenter', icon: MergeIcon },
    DIVIDER,
    { id: 'home.percent', icon: PercentIcon },
  ],
  icons: ICONS,
  zoom: { min: 1, max: 1, steps: [1], initial: 1, phone: 1 },
  checked,
  panelCommands: {},
  context: ['edit.cut', 'edit.copy', 'edit.paste', 'home.bold', 'home.italic', 'edit.clearContents'],
  Canvas: GridCanvas,
  Header: FormulaBar,
  ToolbarExtra: NumberFormat,
}
