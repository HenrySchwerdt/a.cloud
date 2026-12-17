import { expect, test } from 'vitest'
import { HttpFailure } from '@/http/client'
import { translatorFor } from '@/i18n'
import { errorFor, problemOf } from './fieldErrors'
import { actionLabel } from './ruleText'

const t = translatorFor('en')

test('a server field error lands under its own control and an unknown field stays general', () => {
  const scope = problemOf(t, new HttpFailure(422, 'invalid', 'the scope does not exist', 'scope'))
  expect(scope.field).toBe('scope')
  expect(errorFor(scope, 'scope')).toContain('no longer exists')
  expect(errorFor(scope, 'name')).toBeNull()
  const general = problemOf(t, new HttpFailure(422, 'invalid', 'use allow or deny', 'effect'))
  expect(general.field).toBeNull()
  expect(general.text).toBe(t('error.code.invalid', { n: 0 }))
  expect(errorFor(null, 'actions')).toBeNull()
})

test('actions have a short readable name', () => {
  expect(actionLabel(t, 'files.share.link')).toBe('Create public links')
  expect(actionLabel(t, 'unknown.action')).toBe('unknown.action')
})
