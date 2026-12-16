import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { FolderIcon } from 'lucide-react'
import { NavItem, navItemClass } from './NavItem'

const ACCENT = /(^|:)(text|bg|border)-(primary|selected|ring|signal-[a-z]+)(\/\d+)?$/

function classesOf(html: string): string[] {
  const link = /<a [^>]*class="([^"]*)"/.exec(html)
  return link?.[1]?.split(/\s+/) ?? []
}

describe('NavItem', () => {
  test('an inactive entry is secondary grey text with no accent colour', () => {
    const html = renderToStaticMarkup(<NavItem href="/files" icon={FolderIcon} label="Files" active={false} />)
    const classes = classesOf(html)
    expect(classes).toContain('text-muted-foreground')
    expect(classes.filter((name) => ACCENT.test(name))).toEqual([])
    expect(html).not.toContain('aria-current')
  })

  test('an active entry is dark text on light grey, never the accent', () => {
    const html = renderToStaticMarkup(<NavItem href="/files" icon={FolderIcon} label="Files" active />)
    expect(html).toContain('aria-current="page"')
    const active = navItemClass.split(/\s+/).filter((name) => name.startsWith('aria-[current=page]:'))
    expect(active).toEqual(expect.arrayContaining(['aria-[current=page]:bg-accent', 'aria-[current=page]:text-foreground', 'aria-[current=page]:font-medium']))
    expect(classesOf(html).filter((name) => ACCENT.test(name))).toEqual([])
  })
})
