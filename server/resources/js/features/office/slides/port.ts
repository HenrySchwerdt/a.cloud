import { createHttpPort } from '../port/httpPort'
import type { OfficePort } from '../port/types'
import type { SavedOfficeWire } from '../pageProps'
import type { SlidesChange, SlidesModel } from './model'

export function createSlidesPort(fileId: number, onSaved: (saved: SavedOfficeWire) => void): OfficePort<SlidesModel, SlidesChange> {
  return createHttpPort<SlidesModel, SlidesChange>(fileId, (change) => change.build(), false, onSaved)
}
