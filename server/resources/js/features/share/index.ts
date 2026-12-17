import { lazy } from 'react'

export const BulkShareDialog = lazy(() => import('./BulkShareDialog'))
export const ShareDialog = lazy(() => import('./ShareDialog'))
export { AccessSentence } from './AccessSentence'
export { AccessDialog, type AccessDialogProps, type AccessEntry, type AccessLabels, type AccessRole, type Grantee } from './AccessDialog'
