import { Redo2Icon, Undo2Icon } from 'lucide-react'
import type { EditorAdapter } from '@/ui/editor/adapter'
import { FormulaBar } from './FormulaBar'
import { GridCanvas } from './GridCanvas'
import { ICONS } from './icons'
import { NumberFormat } from './NumberFormat'
import { checked } from './state'

export const spreadsheetAdapter: EditorAdapter = {
  kind: 'spreadsheet',
  queries: { cell: 'cell.get' },
  tabs: ['Edit', 'Home', 'Insert', 'Formulas', 'Data', 'Review', 'View'],
  quick: [
    { id: 'edit.undo', icon: Undo2Icon },
    { id: 'edit.redo', icon: Redo2Icon },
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
