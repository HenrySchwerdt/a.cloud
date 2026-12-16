import { describe, expect, test } from 'vitest'
import { memberOf } from '../fixtures'
import { activeMention, bodyParts, filterMembers, insertMention, mentionedIds } from './mentions'

const members = [memberOf('Anna Weber', 'anna'), memberOf('Bob Stone', 'bob'), memberOf('Gone Guest', 'gone', { membership: 'leave' })]

describe('mentions', () => {
  test('an @ at the start or after a space opens a mention with the typed query', () => {
    expect(activeMention('Hi @an', 6)).toEqual({ start: 3, query: 'an' })
    expect(activeMention('@', 1)).toEqual({ start: 0, query: '' })
  })

  test('an @ inside a word or followed by a space is not a mention', () => {
    expect(activeMention('mail@an', 7)).toBeNull()
    expect(activeMention('Hi @an ba', 9)).toBeNull()
  })

  test('picking a member replaces the query with the name and moves the caret behind it', () => {
    const mention = activeMention('Hi @an there', 6)
    expect(mention).not.toBeNull()
    if (!mention) return
    expect(insertMention('Hi @an there', mention, 6, 'Anna Weber')).toEqual({ text: 'Hi @Anna Weber  there', caret: 15 })
  })

  test('suggestions only list joined members that match the name or username', () => {
    expect(filterMembers(members, 'an').map((member) => member.username)).toEqual(['anna'])
    expect(filterMembers(members, '').map((member) => member.username)).toEqual(['anna', 'bob'])
  })

  test('the ids of mentioned members are collected once', () => {
    expect(mentionedIds('@Anna Weber and @anna, hi @Bob Stone', members)).toEqual(['@anna:example.test', '@bob:example.test'])
    expect(mentionedIds('no mention, mail@bob.test', members)).toEqual([])
  })

  test('a body is split into plain text, mentions and safe links', () => {
    const parts = bodyParts('Hi @Anna Weber see https://example.test/x. Done', ['Anna Weber', 'anna'])
    expect(parts.map((part) => [part.text, part.mention, part.href])).toEqual([
      ['Hi ', false, null],
      ['@Anna Weber', true, null],
      [' see ', false, null],
      ['https://example.test/x', false, 'https://example.test/x'],
      ['. Done', false, null],
    ])
  })
})
