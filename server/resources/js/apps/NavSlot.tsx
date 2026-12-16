import { NAV_SLOT, slotTarget } from '@/ui/hooks/slot'

export function NavSlot() {
  return <div ref={slotTarget(NAV_SLOT)} />
}
