import type { Dispatch } from 'react'
import { later } from '@/ui/timers'
import { setLink } from './commands/marks'
import { insertImageBlock, selectedImage } from './image/imageOps'
import { setImageAlt } from './image/imageOps'
import { AltDialog } from './dialogs/AltDialog'
import { PageSetupDialog } from './dialogs/PageSetupDialog'
import { SymbolsDialog } from './dialogs/SymbolsDialog'
import { insertText } from './commands/insert'
import { ImageDialog } from './dialogs/ImageDialog'
import { LinkDialog } from './dialogs/LinkDialog'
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
    case 'image':
      return (
        <ImageDialog
          maxWidthPt={contentWidth}
          onClose={close}
          onPick={(image) => {
            close()
            engine.exec(insertImageBlock(image.src, image.width, image.height, image.alt))
          }}
        />
      )
    case 'alt':
      return <AltDialog initial={selectedImage(engine.getState())?.alt ?? ''} onClose={close} onApply={(alt) => {
        close()
        engine.exec(setImageAlt(alt))
      }} />
    case 'symbols':
      return <SymbolsDialog onClose={close} onPick={(symbol) => {
        close()
        engine.exec(insertText(symbol))
      }} />
    case 'page':
      return <PageSetupDialog page={page} onClose={close} onApply={(next) => {
        close()
        engine.setPage(next)
      }} />
    case 'wordCount':
      return <WordCountDialog engine={engine} onClose={close} />
    case null:
      return null
  }
}
