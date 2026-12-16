import { moveFocus, useHotkeys } from './useHotkeys'

export function useListKeys(selector: string): void {
  useHotkeys((event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return
    if (event.key === 'j' || event.key === 'k') {
      event.preventDefault()
      moveFocus(selector, event.key === 'j' ? 1 : -1)
    } else if (event.key === 'Escape' && document.activeElement instanceof HTMLElement && document.activeElement.matches(selector)) {
      document.activeElement.blur()
    }
  })
}
