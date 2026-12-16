import type { DocumentModel } from './wire'

export type DocsModel = DocumentModel
export type DocsChange = { build: () => DocumentModel }

export const mergeDocsChange = (_earlier: DocsChange, later: DocsChange): DocsChange => later
