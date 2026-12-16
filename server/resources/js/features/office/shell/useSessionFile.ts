import { useSyncExternalStore } from 'react'
import type { OfficeSession } from '../session'
import type { OfficeFileInfo } from './types'

export function useSessionFile<Model, Change>(session: OfficeSession<Model, Change>): OfficeFileInfo {
  return useSyncExternalStore(session.subscribeFile, session.getFile, session.getFile)
}
