import { redo, undo } from 'prosemirror-history'
import { selectAll } from 'prosemirror-commands'
import type { Dispatch } from 'react'
import type { CommandHandlers } from '../commands/types'
import { clearFormatting } from './commands/clear'
import { insertPageBreak } from './commands/insert'
import { changeListLevel, toggleList } from './commands/lists'
import { toggle } from './commands/marks'
import { changeIndent, setAlign, setLineSpacing } from './commands/paragraph'
import { STYLE_CHOICES, setStyle } from './commands/styles'
import type { DocsEngine } from './engine/DocsEngine'
import { TABLE_COMMANDS } from './commands/tables'
import { clampZoom, type UiAction, type UiState } from './uiState'

export function docsHandlers(engine: DocsEngine, ui: UiState, dispatch: Dispatch<UiAction>, save: () => void): CommandHandlers {
  const run = (command: Parameters<DocsEngine['exec']>[0]) => () => void engine.exec(command)
  const styles = Object.fromEntries(STYLE_CHOICES.map(({ command, style }) => [command, run(setStyle(style, engine.resolver))]))
  const tables = Object.fromEntries(Object.entries(TABLE_COMMANDS).map(([id, command]) => [id, run(command)]))
  return {
    ...tables,
    save,
    undo: () => void engine.exec(undo),
    redo: () => void engine.exec(redo),
    selectAll: run(selectAll),
    bold: run(toggle('bold')),
    italic: run(toggle('italic')),
    underline: run(toggle('underline')),
    strike: run(toggle('strike')),
    superscript: run(toggle('superscript')),
    subscript: run(toggle('subscript')),
    clearFormat: run(clearFormatting),
    alignLeft: run(setAlign('left')),
    alignCenter: run(setAlign('center')),
    alignRight: run(setAlign('right')),
    alignJustify: run(setAlign('justify')),
    bullets: run(toggleList('bullet')),
    numbering: run(toggleList('ordered')),
    checklist: run(toggleList('check')),
    indentMore: () => void (engine.getToolbar().list ? engine.exec(changeListLevel(1)) : engine.exec(changeIndent(1))),
    indentLess: () => void (engine.getToolbar().list ? engine.exec(changeListLevel(-1)) : engine.exec(changeIndent(-1))),
    spacingSingle: run(setLineSpacing(1)),
    spacing115: run(setLineSpacing(1.15)),
    spacing15: run(setLineSpacing(1.5)),
    spacingDouble: run(setLineSpacing(2)),
    pageBreak: run(insertPageBreak()),
    find: () => dispatch({ type: 'find', mode: 'find' }),
    findReplace: () => dispatch({ type: 'find', mode: 'replace' }),
    wordCount: () => dispatch({ type: 'dialog', dialog: 'wordCount' }),
    outline: () => dispatch({ type: 'toggleOutline' }),
    link: () => dispatch({ type: 'dialog', dialog: 'link' }),
    image: () => dispatch({ type: 'dialog', dialog: 'image' }),
    table: () => dispatch({ type: 'dialog', dialog: 'table' }),
    rulers: () => dispatch({ type: 'toggleRulers' }),
    zoomIn: () => dispatch({ type: 'zoom', zoom: clampZoom(ui.zoom + 0.1) }),
    zoomOut: () => dispatch({ type: 'zoom', zoom: clampZoom(ui.zoom - 0.1) }),
    zoomFit: () => dispatch({ type: 'zoom', zoom: 1 }),
    ...styles,
  }
}
