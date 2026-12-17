import { useT } from '@/i18n'
import type { AdapterContext } from '@/ui/editor/adapter'
import { useEngineWindow } from '@/ui/hooks/useEngineWindow'
import { EMPTY_DECK } from './empty'
import { isDeckView } from './types'

export function Status({ session }: AdapterContext) {
  const t = useT()
  const view = useEngineWindow(session, {}, isDeckView) ?? EMPTY_DECK
  return (
    <>
      <span data-testid="engine-status-slide">{t('office.deck.slideOf', { n: view.current + 1, total: view.slides.length })}</span>
      {view.selected.length > 0 ? <span data-testid="engine-status-selection">{t('office.deck.selected', { n: view.selected.length })}</span> : null}
    </>
  )
}
