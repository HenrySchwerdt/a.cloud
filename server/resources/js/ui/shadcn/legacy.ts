const LEGACY_POPUPS = '.MuiPopover-root, .MuiPopper-root, .MuiModal-root, .MuiAutocomplete-popper, [data-sonner-toaster]'

type Outside = { target: EventTarget | null; preventDefault: () => void }

export function keepLegacyPopups(event: Outside) {
  if (event.target instanceof Element && event.target.closest(LEGACY_POPUPS)) event.preventDefault()
}
