import { describe, expect, it } from 'vitest'
import { de, en } from '@/i18n/messages'
import { AUDIT_ACTIONS, AUDIT_APPS } from './actions'

describe('the audit log catalogue', () => {
  it('has a label and a plain sentence in both languages for every event type', () => {
    for (const action of AUDIT_ACTIONS) {
      for (const catalogue of [en, de]) {
        const labels: Record<string, string> = catalogue
        expect(labels[`audit.action.${action}`], `label of ${action}`).toBeTruthy()
        expect(labels[`audit.sentence.${action}`], `sentence of ${action}`).toContain('{actor}')
      }
    }
  })

  it('lists every action exactly once and puts each in an app', () => {
    expect(new Set(AUDIT_ACTIONS).size).toBe(AUDIT_ACTIONS.length)
    const prefixes = AUDIT_APPS.flatMap((app) => app.prefixes.split(','))
    for (const action of AUDIT_ACTIONS) {
      expect(prefixes.some((prefix) => action.startsWith(prefix)), action).toBe(true)
    }
  })
})
