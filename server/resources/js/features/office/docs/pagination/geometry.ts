import type { PageSetup } from '../wire'
import { PX_PER_PT } from '../schema/units'
import type { Geometry } from './paginate'

export const PAGE_GAP_PX = 16

export function pageGeometry(page: PageSetup): Geometry {
  const { top, bottom } = page.margin
  return { contentHeight: (page.height - top - bottom) * PX_PER_PT, gap: (top + bottom) * PX_PER_PT + PAGE_GAP_PX }
}
