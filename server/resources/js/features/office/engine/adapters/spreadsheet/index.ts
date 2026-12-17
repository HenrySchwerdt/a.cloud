import { Redo2Icon, Undo2Icon } from 'lucide-react'
import type { EditorAdapter } from '@/ui/editor/adapter'
import { FormulaBar } from './FormulaBar'
import { GridCanvas } from './GridCanvas'
import { ICONS } from './icons'
import { NumberFormat } from './NumberFormat'
import { checked } from './state'
import { Status } from './Status'

export const spreadsheetAdapter: EditorAdapter = {
  kind: 'spreadsheet',
  queries: { cell: 'cell.get' },
  tabs: ['Edit', 'Home', 'Insert', 'Formulas', 'Data', 'Review', 'View'],
  quick: [
    { id: 'edit.undo', icon: Undo2Icon },
    { id: 'edit.redo', icon: Redo2Icon },
  ],
  icons: ICONS,
  zoom: { min: 0.5, max: 2, steps: [0.5, 0.75, 1, 1.25, 1.5, 2], initial: 1, phone: 1 },
  checked,
  panelCommands: {},
  context: ['edit.cut', 'edit.copy', 'edit.paste', 'home.bold', 'home.italic', 'edit.clearContents'],
  Canvas: GridCanvas,
  Status,
  Header: FormulaBar,
  tabExtras: { Home: NumberFormat },
  extraWidth: 240,
}
