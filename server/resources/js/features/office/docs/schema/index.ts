import { Schema } from 'prosemirror-model'
import { MARKS } from './marks'
import { buildNodes, type MediaUrl } from './nodes'
import type { StyleResolver } from './styles'

export function createSchema(resolver: StyleResolver, media: MediaUrl): Schema {
  return new Schema({ nodes: buildNodes(resolver, media), marks: MARKS })
}
