import { lazy } from 'react'

export const Viewer = lazy(() => import('./Viewer'))
export { viewerKind, type ViewerItem } from './viewerState'
export type { ViewerProps } from './Viewer'
