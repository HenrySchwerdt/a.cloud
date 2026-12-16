import { useEffect } from 'react'
import { later } from '../timers'

export function useAutoClose(open: boolean, ms: number, onClose: () => void): void {
  useEffect(() => (open ? later(onClose, ms) : undefined), [open, ms, onClose])
}
