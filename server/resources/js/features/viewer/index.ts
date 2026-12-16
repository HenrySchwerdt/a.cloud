import { lazy } from 'react'

export const Viewer = lazy(() => import('./Viewer'))
export type { ViewerItem } from './viewerState'
export type { ViewerProps } from './Viewer'
