import { addColumnAfter, addColumnBefore, addRowAfter, addRowBefore, deleteColumn, deleteRow, deleteTable, mergeCells, splitCell } from 'prosemirror-tables'

export const TABLE_COMMANDS = {
  tRowAbove: addRowBefore,
  tRowBelow: addRowAfter,
  tColLeft: addColumnBefore,
  tColRight: addColumnAfter,
  tRowDelete: deleteRow,
  tColDelete: deleteColumn,
  tDelete: deleteTable,
  tMerge: mergeCells,
  tSplit: splitCell,
} as const
