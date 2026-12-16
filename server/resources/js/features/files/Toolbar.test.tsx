import { describe, expect, test } from 'vitest'
import { drawnIcons, emptyIcons, iconNamesShownAsText, renderWithTheme } from '@/ui/iconAudit'
import { Toolbar } from './Toolbar'
import type { Sorting } from './viewState'

const cases: ['list' | 'grid', Sorting, boolean][] = [
  ['list', { key: 'name', dir: 'asc' }, false],
  ['grid', { key: 'size', dir: 'desc' }, true],
]

describe('the files toolbar', () => {
  test.each(cases)('in %s layout draws every icon and shows no icon name as text', (layout, sorting, panelOpen) => {
    const html = renderWithTheme(<Toolbar lead={null} layout={layout} onLayout={() => undefined} sorting={sorting} onSort={() => undefined} panelOpen={panelOpen} onTogglePanel={() => undefined} />)
    expect(drawnIcons(html).length).toBeGreaterThanOrEqual(3)
    expect(emptyIcons(html)).toEqual([])
    expect(iconNamesShownAsText(html)).toEqual([])
  })
})
