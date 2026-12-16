import type { Dispatch } from 'react'
import { later } from '@/ui/timers'
import { setLink } from './commands/marks'
import { insertImage, insertTable } from './commands/insert'
import { ImageDialog } from './dialogs/ImageDialog'
import { LinkDialog } from './dialogs/LinkDialog'
import { TableDialog } from './dialogs/TableDialog'
import { WordCountDialog } from './dialogs/WordCountDialog'
import type { DocsEngine } from './engine/DocsEngine'
import type { UiAction, UiState } from './uiState'

type Props = { engine: DocsEngine; ui: UiState; dispatch: Dispatch<UiAction> }

export function DocsDialogs({ engine, ui, dispatch }: Props) {
  const close = () => {
    dispatch({ type: 'dialog', dialog: null })
    later(() => engine.getView()?.focus(), 0)
  }
  const page = engine.getPage()
  const contentWidth = page.width - page.margin.left - page.margin.right
  switch (ui.dialog) {
    case 'link': {
      const current = engine.getToolbar().link
      return (
        <LinkDialog
          initial={current ?? ''}
          canRemove={current !== null}
          onClose={close}
          onApply={(href) => {
            close()
            engine.exec(setLink(href))
          }}
          onRemove={() => {
            close()
            engine.exec(setLink(null))
          }}
        />
      )
    }
    case 'table':
      return (
        <TableDialog
          onClose={close}
          onPick={(rows, cols) => {
            close()
            engine.exec(insertTable(rows, cols, contentWidth))
          }}
        />
      )
    case 'image':
      return (
        <ImageDialog
          maxWidthPt={contentWidth}
          onClose={close}
          onPick={(image) => {
            close()
            engine.exec(insertImage(image.src, image.width, image.height, image.alt))
          }}
        />
      )
    case 'wordCount':
      return <WordCountDialog engine={engine} onClose={close} />
    case null:
      return null
  }
}
