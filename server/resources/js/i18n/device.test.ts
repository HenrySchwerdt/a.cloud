import { describe, expect, test } from 'vitest'
import { translatorFor } from '@/i18n'
import { deviceLabel, isMobileDevice, parseDevice } from './device'

const t = translatorFor('en')

describe('device', () => {
  test('names the browser and the system', () => {
    expect(parseDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/160.0.0.0 Safari/537.36')).toEqual({ browser: 'Chrome', system: 'macOS', client: null })
    expect(parseDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile Safari/604.1')).toMatchObject({ browser: 'Safari', system: 'iOS' })
    expect(parseDevice('Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0')).toMatchObject({ browser: 'Firefox', system: 'Linux' })
  })

  test('labels through the translation function', () => {
    expect(deviceLabel(t, 'Mozilla/5.0 (Macintosh) Chrome/160.0 Safari/537.36')).toBe('Chrome on macOS')
    expect(deviceLabel(t, 'Nextcloud-android/3.28')).toBe('Nextcloud-android')
    expect(deviceLabel(t, '')).toBeNull()
  })

  test('recognises phones', () => {
    expect(isMobileDevice('Mozilla/5.0 (Linux; Android 14) Mobile')).toBe(true)
    expect(isMobileDevice('Mozilla/5.0 (Macintosh)')).toBe(false)
  })
})
