import { expect, test } from 'vitest'
import { resultsHref, sinceSeconds, withPerson, withoutPerson } from './route'

test('a person is added to the query once and can be taken out again', () => {
  const added = withPerson('budget', 'Anna Weber')
  expect(added).toBe('budget von:"Anna Weber"')
  expect(withPerson(added, 'Anna Weber')).toBe(added)
  expect(withoutPerson(added, 'Anna Weber')).toBe('budget')
})

test('date buckets count back from now and unknown labels have no bound', () => {
  expect(sinceSeconds('week', 7 * 86_400_000)).toBe(0)
  expect(sinceSeconds('later', 1)).toBeNull()
})

test('the results link keeps only what narrows the search', () => {
  expect(resultsHref('a', { kinds: ['file'], from: 5 })).toBe('/search/results?q=a&kinds=file&from=5')
  expect(resultsHref('a')).toBe('/search/results?q=a')
})
