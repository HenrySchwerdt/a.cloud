import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { PlusIcon } from 'lucide-react'
import { SplitButton } from './SplitButton'

describe('SplitButton', () => {
  test('is a main button plus a menu button, both labelled', () => {
    const html = renderToStaticMarkup(<SplitButton icon={PlusIcon} label="Insert" menuLabel="More" entries={[]} onPress={() => undefined} />)
    expect(html).toContain('aria-label="Insert"')
    expect(html).toContain('aria-label="More"')
  })
})
