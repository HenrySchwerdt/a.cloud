export type DocsModel = { kind: 'document' }
export type DocsChange = DocsModel

export const mergeDocsChange = (_earlier: DocsChange, later: DocsChange): DocsChange => later
