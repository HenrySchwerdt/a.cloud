const TOASTER = '[data-sonner-toaster]'

type Outside = { target: EventTarget | null; preventDefault: () => void }

export function keepLegacyPopups(event: Outside) {
  if (event.target instanceof Element && event.target.closest(TOASTER)) event.preventDefault()
}
