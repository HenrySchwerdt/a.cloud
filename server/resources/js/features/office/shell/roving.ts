export const ROVING_ATTRIBUTE = 'data-roving'

function stops(root: HTMLElement): HTMLElement[] {
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, {
    acceptNode: (node) => (node instanceof HTMLElement && node.hasAttribute(ROVING_ATTRIBUTE) && !node.hasAttribute('disabled') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP),
  })
  const found: HTMLElement[] = []
  for (let node = walker.nextNode(); node; node = walker.nextNode()) if (node instanceof HTMLElement) found.push(node)
  return found
}

export function nextStop(root: HTMLElement, current: HTMLElement | null, key: string): HTMLElement | null {
  const all = stops(root)
  if (all.length === 0) return null
  const index = current ? all.indexOf(current) : -1
  if (key === 'Home') return all[0] ?? null
  if (key === 'End') return all[all.length - 1] ?? null
  if (key === 'ArrowRight') return all[(index + 1) % all.length] ?? null
  if (key === 'ArrowLeft') return all[(index - 1 + all.length) % all.length] ?? null
  return null
}

export function rovingOwner(target: EventTarget | null): HTMLElement | null {
  let element = target instanceof HTMLElement ? target : null
  while (element && !element.hasAttribute(ROVING_ATTRIBUTE)) element = element.parentElement
  return element
}

export function isTextField(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement
}
