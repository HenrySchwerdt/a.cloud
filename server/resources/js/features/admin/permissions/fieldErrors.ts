import type { MessageKey, Translator } from '@/i18n'
import { failureText } from '@/i18n/serverErrors'

export type RuleField = 'name' | 'description' | 'actions' | 'principal' | 'scope' | 'condition'

export type Problem = { field: RuleField | null; text: string }

const MESSAGES: Record<RuleField, MessageKey> = {
  name: 'admin.permissions.error.name',
  description: 'admin.permissions.error.description',
  actions: 'admin.permissions.error.actions',
  principal: 'admin.permissions.error.principal',
  scope: 'admin.permissions.error.scope',
  condition: 'admin.permissions.error.condition',
}

function fieldOf(failure: unknown): RuleField | null {
  if (typeof failure !== 'object' || failure === null || !('field' in failure)) return null
  const named = failure.field
  return Object.keys(MESSAGES).find((field): field is RuleField => field === named) ?? null
}

export function problemOf(t: Translator, failure: unknown): Problem {
  const field = fieldOf(failure)
  return { field, text: field ? t(MESSAGES[field]) : failureText(t, failure) }
}

export function errorFor(problem: Problem | null, field: RuleField): string | null {
  return problem?.field === field ? problem.text : null
}
