import type { ComponentProps } from 'react'
import { createPortal } from 'react-dom'
import { BAR_SLOT, useSlot } from './hooks/slot'
import { SearchField } from './kit/SearchField'

export function AppSearch(props: ComponentProps<typeof SearchField>) {
  const target = useSlot(BAR_SLOT)
  return target ? createPortal(<SearchField {...props} maxWidth="100%" />, target) : null
}
