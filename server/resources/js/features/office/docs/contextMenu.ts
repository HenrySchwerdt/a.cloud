import { SEP, cmd } from '../shell/menuNodes'
import type { MenuNode } from '../shell/types'

export const DOCS_CONTEXT_MENU: readonly MenuNode[] = [
  cmd('cut'),
  cmd('copy'),
  cmd('paste'),
  cmd('pastePlain'),
  SEP,
  cmd('link'),
  SEP,
  cmd('tRowAbove'),
  cmd('tRowBelow'),
  cmd('tColLeft'),
  cmd('tColRight'),
  SEP,
  cmd('tRowDelete'),
  cmd('tColDelete'),
  cmd('tDelete'),
  SEP,
  cmd('tMerge'),
  cmd('tSplit'),
]
