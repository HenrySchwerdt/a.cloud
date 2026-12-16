import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { PersonPicker, type PickedPerson } from './PersonPicker'

const chosen: PickedPerson[] = [
  { id: 'user-1', name: 'Ada Lovelace', email: 'ada@example.test' },
  { id: 'user-2', name: 'Grace Hopper', email: 'grace@example.test' },
]

function render(people: readonly PickedPerson[]) {
  return renderToStaticMarkup(<PersonPicker chosen={people} onChange={() => undefined} useMatches={() => []} label="Attendees" placeholder="Add person" removeLabel={(name) => `Remove ${name}`} />)
}

describe('PersonPicker', () => {
  test('every chosen person is a row with name, email and a remove button', () => {
    const html = render(chosen)
    expect(html).toContain('Ada Lovelace')
    expect(html).toContain('grace@example.test')
    expect(html).toContain('aria-label="Remove Ada Lovelace"')
    expect(html).toContain('aria-label="Remove Grace Hopper"')
  })

  test('the search field carries the label and placeholder', () => {
    const html = render([])
    expect(html).toContain('Attendees')
    expect(html).toContain('placeholder="Add person"')
    expect(html).not.toContain('Remove')
  })

  test('no suggestions are shown before anything is typed', () => {
    const html = renderToStaticMarkup(
      <PersonPicker
        chosen={[]}
        onChange={() => undefined}
        useMatches={() => [{ id: 9, username: 'nobody@example.test', displayName: 'Nobody' }]}
        label="Attendees"
        placeholder="Add person"
        removeLabel={(name) => name}
      />,
    )
    expect(html).not.toContain('nobody@example.test')
  })
})
