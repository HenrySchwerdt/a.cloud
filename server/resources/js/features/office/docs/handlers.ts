import { redo, undo } from 'prosemirror-history'
import { execClipboard, readClipboard } from '@/ui/hooks/clipboard'
import { printPage } from '@/ui/hooks/saveText'
import { togglePaintFormat } from './plugins/paintFormat'
import { selectAll } from 'prosemirror-commands'
import type { Dispatch } from 'react'
import type { CommandHandlers } from '../commands/types'
import { clearFormatting } from './commands/clear'
import { insertDateText, insertPageBreak } from './commands/insert'
import { changeListLevel, toggleList } from './commands/lists'
import { toggle } from './commands/marks'
import { changeIndent, setAlign, setLineSpacing } from './commands/paragraph'
import { STYLE_CHOICES, setStyle } from './commands/styles'
import type { DocsEngine } from './engine/DocsEngine'
import { TABLE_COMMANDS } from './commands/tables'
import { insertPageNumber, openHeaderFooter } from './commands/headerFooter'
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
    paintFormat: run(togglePaintFormat),
    lineSpacing: () => undefined,
    print: () => printPage(),
    copy: () => {
      engine.getView()?.focus()
      execClipboard('copy')
    },
    paste: () => {
      void readClipboard().then((content) => {
        const view = engine.getView()
        if (!content || !view) return
        view.focus()
        if (content.html) view.pasteHTML(content.html)
        else view.pasteText(content.text)
      })
    },
    pastePlain: () => {
      void readClipboard().then((content) => {
        const view = engine.getView()
        if (!content || !view) return
        view.focus()
        view.pasteText(content.text)
      })
    },
    cut: () => {
      engine.getView()?.focus()
      execClipboard('cut')
    },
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
    pageSetup: () => dispatch({ type: 'dialog', dialog: 'page' }),
    symbols: () => dispatch({ type: 'dialog', dialog: 'symbols' }),
    insertDate: run(insertDateText),
    header: () => openHeaderFooter(engine, dispatch, 'header'),
    footer: () => openHeaderFooter(engine, dispatch, 'footer'),
    pageNumber: () => insertPageNumber(engine, dispatch),
    comment: () => dispatch({ type: 'comments', open: true, composing: true }),
    comments: () => dispatch({ type: 'comments', open: !ui.comments }),
    outline: () => dispatch({ type: 'toggleOutline' }),
    tableGrid: () => undefined,
    link: () => dispatch({ type: 'dialog', dialog: 'link' }),
    image: () => dispatch({ type: 'dialog', dialog: 'image' }),
    rulers: () => dispatch({ type: 'toggleRulers' }),
    zoomIn: () => dispatch({ type: 'zoom', zoom: clampZoom(ui.zoom + 0.1) }),
    zoomOut: () => dispatch({ type: 'zoom', zoom: clampZoom(ui.zoom - 0.1) }),
    zoomFit: () => dispatch({ type: 'zoom', zoom: 1 }),
    ...styles,
  }
}
