import { makeMarker } from './build'
import { parseDom } from './parse'
import type { TextBoxApi } from './types'

const LARGE = 'xxx-large'

function blocksIn(root: HTMLElement, range: Range | null): HTMLElement[] {
  const blocks = [...root.children].filter((child): child is HTMLElement => child instanceof HTMLElement)
  return range ? blocks.filter((block) => range.intersectsNode(block)) : blocks.slice(0, 1)
}

type Props = { bullet?: { kind?: string }; [key: string]: unknown }

function propsOf(block: HTMLElement): Props {
  return block.dataset.props ? JSON.parse(block.dataset.props) : { level: 0 }
}

function bulleted(block: HTMLElement): boolean {
  return propsOf(block).bullet?.kind === 'char'
}

type Options = { bulletMarker: string; bulletSizePx: number; onChange: () => void }

export function createApi(root: HTMLElement, options: Options): TextBoxApi & { dispose: () => void } {
  let saved: Range | null = null
  const remember = () => {
    const selection = document.getSelection()
    if (selection && selection.rangeCount > 0 && root.contains(selection.anchorNode)) saved = selection.getRangeAt(0).cloneRange()
  }
  const restore = () => {
    root.focus({ preventScroll: true })
    const selection = document.getSelection()
    if (saved && selection) {
      selection.removeAllRanges()
      selection.addRange(saved)
    }
  }
  document.addEventListener('selectionchange', remember)
  const styled = (action: () => void) => {
    restore()
    document.execCommand('styleWithCSS', false, 'true')
    action()
    remember()
    options.onChange()
  }
  return {
    command: (name, value) => styled(() => document.execCommand(name, false, value)),
    setSizePx: (px) => styled(() => {
      document.execCommand('fontSize', false, '7')
      root.querySelectorAll<HTMLElement>('font[size="7"], span').forEach((element) => {
        const large = element.tagName === 'FONT' || element.style.fontSize === LARGE
        if (!large) return
        const span = element.tagName === 'FONT' ? document.createElement('span') : element
        if (span !== element) span.append(...element.childNodes)
        span.style.fontSize = `${px}px`
        if (span !== element) element.replaceWith(span)
      })
    }),
    setAlign: (align) => {
      restore()
      for (const block of blocksIn(root, saved)) {
        block.dataset.props = JSON.stringify({ ...propsOf(block), align })
        block.style.textAlign = align
      }
      options.onChange()
    },
    toggleBullets: () => {
      restore()
      const blocks = blocksIn(root, saved)
      const on = blocks.every(bulleted)
      for (const block of blocks) {
        block.dataset.props = JSON.stringify({ ...propsOf(block), bullet: on ? { kind: 'none' } : { kind: 'char', char: options.bulletMarker } })
        block.querySelector('[data-marker]')?.remove()
        if (!on) block.prepend(makeMarker(options.bulletMarker, options.bulletSizePx))
      }
      options.onChange()
    },
    state: (name) => {
      try {
        return document.queryCommandState(name)
      } catch {
        return false
      }
    },
    sizePx: () => {
      const node = document.getSelection()?.anchorNode
      const element = node instanceof HTMLElement ? node : node?.parentElement
      const target = element === root ? root.firstElementChild : element
      return target && root.contains(target) ? Number.parseFloat(getComputedStyle(target).fontSize) : null
    },
    focus: restore,
    read: () => parseDom(root),
    dispose: () => document.removeEventListener('selectionchange', remember),
  }
}
