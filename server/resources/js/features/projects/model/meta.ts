import type { IssueTypeView, ProjectConfigView, WorkflowStatusView } from '@/types/api'
import type { ProjectsKey } from '../messages'

export type PriorityMeta = { value: number; key: ProjectsKey; icon: 'keyboard_double_arrow_up' | 'keyboard_arrow_up' | 'remove' | 'keyboard_arrow_down' | 'keyboard_double_arrow_down'; color: string }

export const PRIORITIES: readonly PriorityMeta[] = [
  { value: 5, key: 'prj.priority.highest', icon: 'keyboard_double_arrow_up', color: '#d93025' },
  { value: 4, key: 'prj.priority.high', icon: 'keyboard_arrow_up', color: '#e8710a' },
  { value: 3, key: 'prj.priority.medium', icon: 'remove', color: '#f9ab00' },
  { value: 2, key: 'prj.priority.low', icon: 'keyboard_arrow_down', color: '#1a73e8' },
  { value: 1, key: 'prj.priority.lowest', icon: 'keyboard_double_arrow_down', color: '#5f6368' },
]

const MEDIUM: PriorityMeta = { value: 3, key: 'prj.priority.medium', icon: 'remove', color: '#f9ab00' }

export function priorityMeta(value: number): PriorityMeta {
  return PRIORITIES.find((p) => p.value === value) ?? MEDIUM
}

export const CATEGORIES = ['todo', 'progress', 'done'] as const

export function categoryTone(category: string): 'neutral' | 'primary' | 'success' {
  return category === 'done' ? 'success' : category === 'progress' ? 'primary' : 'neutral'
}

export type Lookup = {
  type: (id: number) => IssueTypeView | undefined
  status: (id: number) => WorkflowStatusView | undefined
}

export function lookupOf(config: ProjectConfigView): Lookup {
  const types = new Map(config.types.map((t) => [t.id, t]))
  const statuses = new Map(config.statuses.map((s) => [s.id, s]))
  return { type: (id) => types.get(id), status: (id) => statuses.get(id) }
}

export const ROLE = { viewer: 1, member: 2, admin: 3 } as const

export function mayEdit(role: number): boolean {
  return role >= ROLE.member
}

export function mayAdminister(role: number): boolean {
  return role >= ROLE.admin
}

export const LINK_KINDS = ['blocks', 'relates', 'duplicates', 'causes'] as const
