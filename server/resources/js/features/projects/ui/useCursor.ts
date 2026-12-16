import { useHotkeys } from '@/ui/hooks/useHotkeys'
import { useScope } from '../state/context'

export function useCursor(keys: string[], selected: string | null): void {
  const { open } = useScope()
  useHotkeys((event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return
    const at = selected === null ? -1 : keys.indexOf(selected)
    if (event.key === 'j' || event.key === 'k') {
      const next = keys[event.key === 'j' ? Math.min(at + 1, keys.length - 1) : Math.max(at - 1, 0)]
      if (next) {
        event.preventDefault()
        open(next)
      }
    } else if (event.key === 'Escape' && selected !== null) open(null)
  })
}
