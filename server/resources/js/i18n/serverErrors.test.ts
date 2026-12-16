import { describe, expect, test } from 'vitest'
import { translatorFor } from '.'
import { serverError } from './serverErrors'

describe('serverError', () => {
  const de = translatorFor('de')
  const en = translatorFor('en')

  test('nothing stays nothing', () => {
    expect(serverError(de, undefined)).toBeNull()
    expect(serverError(de, '')).toBeNull()
  })

  test('stable codes are translated', () => {
    expect(serverError(de, 'credentials_invalid')).toBe('Benutzername oder Passwort stimmen nicht')
    expect(serverError(en, 'already_exists')).toBe('That name is already taken')
    expect(serverError(de, 'required')).toBe('Dieses Feld ist erforderlich')
  })

  test('a number after the colon fills the message', () => {
    expect(serverError(de, 'password_too_short:10')).toBe('Verwende mindestens 10 Zeichen')
    expect(serverError(en, 'login_throttled:12')).toBe('Too many attempts. Try again in 12 seconds.')
    expect(serverError(de, 'max_length:64')).toBe('Verwende höchstens 64 Zeichen')
  })

  test('unknown codes fall back to the generic message, free text stays', () => {
    expect(serverError(en, 'something_new')).toBe('Something went wrong. Please try again.')
    expect(serverError(en, 'The file changed in the meantime')).toBe('The file changed in the meantime')
  })
})
