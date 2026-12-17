import type { DomParagraph, DomRun } from './types'

export function makeMarker(text: string, widthPx: number): HTMLElement {
  const marker = document.createElement('span')
  marker.dataset.marker = ''
  marker.contentEditable = 'false'
  marker.style.display = 'inline-block'
  marker.style.width = `${widthPx}px`
  marker.textContent = text
  return marker
}

function buildRun(run: DomRun): Node {
  if (run.kind === 'break') return document.createElement('br')
  const span = document.createElement(run.kind === 'text' && run.href ? 'a' : 'span')
  if (run.kind === 'text' && run.href && span instanceof HTMLAnchorElement) span.href = run.href
  span.textContent = run.text
  if (run.kind === 'field') {
    span.dataset.run = run.json
    span.contentEditable = 'false'
    return span
  }
  for (const [key, value] of Object.entries(run.css)) span.style.setProperty(key, value)
  return span
}

function buildParagraph(paragraph: DomParagraph): HTMLElement {
  const block = document.createElement('div')
  block.dataset.props = paragraph.props
  block.style.textAlign = paragraph.align
  block.style.marginLeft = `${paragraph.indentPx}px`
  block.style.fontSize = `${paragraph.sizePx}px`
  block.style.lineHeight = '1.15'
  if (paragraph.marker) block.append(makeMarker(paragraph.marker, paragraph.sizePx))
  block.append(...paragraph.runs.map(buildRun))
  if (block.querySelector('span:not([data-marker]), br') === null) block.append(document.createElement('br'))
  return block
}

export function buildDom(root: HTMLElement, paragraphs: readonly DomParagraph[]): void {
  root.replaceChildren(...paragraphs.map(buildParagraph))
}
