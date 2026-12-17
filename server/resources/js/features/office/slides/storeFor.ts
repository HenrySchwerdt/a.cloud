import type { OfficeSession } from '../session'
import type { SlidesChange, SlidesModel } from './model'
import { SlidesStore } from './engine/SlidesStore'

const stores = new WeakMap<object, SlidesStore>()

export function storeFor(session: OfficeSession<SlidesModel, SlidesChange>, model: SlidesModel): SlidesStore {
  const known = stores.get(session)
  if (known) return known
  const store = new SlidesStore(model, { writable: !session.readOnly, onChange: (change) => session.controller.change(change) })
  stores.set(session, store)
  return store
}

export function storeOf(session: object): SlidesStore | undefined {
  return stores.get(session)
}
