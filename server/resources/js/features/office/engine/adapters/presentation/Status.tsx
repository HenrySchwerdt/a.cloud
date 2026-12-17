import { useSyncExternalStore } from 'react'
import { useT } from '@/i18n'
import type { AdapterContext } from '@/ui/editor/adapter'
import { EMPTY_DECK } from './empty'
import type { DeckView } from './types'

export function Status({ session }: AdapterContext) {
  const t = useT()
  const tick = useSyncExternalStore(session.subscribe, session.getTick, session.getTick)
  const view = (session.window<DeckView>({}, tick) ?? EMPTY_DECK)
  return (
    <>
      <span data-testid="engine-status-slide">{t('office.deck.slideOf', { n: view.current + 1, total: view.slides.length })}</span>
      {view.selected.length > 0 ? <span data-testid="engine-status-selection">{t('office.deck.selected', { n: view.selected.length })}</span> : null}
    </>
  )
}
