import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { Gallery } from './Gallery'
import { InputSuggestions } from './InputSuggestions'
import { SegmentedIcons } from './SegmentedIcons'

describe('Gallery', () => {
  const items = [{ id: 'a', label: 'Alpha', preview: <i /> }, { id: 'b', label: 'Beta', preview: <i /> }]

  test('marks only the selected option', () => {
    const html = renderToStaticMarkup(<Gallery items={items} selected="b" onPick={() => undefined} />)
    expect(html.match(/aria-selected="true"/g)).toHaveLength(1)
    expect(html).toContain('role="listbox"')
    expect(html).toContain('repeat(4, 1fr)')
  })

  test('honours the column count', () => {
    expect(renderToStaticMarkup(<Gallery items={items} columns={3} onPick={() => undefined} />)).toContain('repeat(3, 1fr)')
  })
})

describe('SegmentedIcons', () => {
  test('renders a labelled group with one pressed button', () => {
    const html = renderToStaticMarkup(<SegmentedIcons label="Align" onPick={() => undefined} items={[{ id: 'l', icon: <i />, label: 'Left', selected: true }, { id: 'r', icon: <i />, label: 'Right', selected: false }]} />)
    expect(html).toContain('aria-label="Align"')
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1)
  })
})

describe('InputSuggestions', () => {
  test('renders nothing without an anchor', () => {
    expect(renderToStaticMarkup(<InputSuggestions anchor={null} label="x" options={[{ id: 'a', label: 'A' }]} active={0} id="s" onPick={() => undefined} />)).toBe('')
  })
})
