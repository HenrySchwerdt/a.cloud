export type SlidesModel = { kind: 'presentation' }
export type SlidesChange = SlidesModel

export const mergeSlidesChange = (_earlier: SlidesChange, later: SlidesChange): SlidesChange => later
