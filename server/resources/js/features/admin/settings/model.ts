import type { InstanceSettingsView, UpdateInstanceSettings } from '@/types/api'

export type Draft = UpdateInstanceSettings

export function draftOf(settings: InstanceSettingsView): Draft {
  return {
    name: settings.name,
    language: settings.language,
    startPage: settings.startPage,
    disabledApps: settings.disabledApps,
    linksEnabled: settings.linksEnabled,
    linkExpiryDays: settings.linkExpiryDays,
    linkPasswordRequired: settings.linkPasswordRequired,
  }
}

export function toggled(apps: string[], app: string, on: boolean): string[] {
  const rest = apps.filter((name) => name !== app)
  return on ? rest : [...rest, app].sort()
}

export function isDirty(draft: Draft, saved: InstanceSettingsView): boolean {
  return JSON.stringify(draft) !== JSON.stringify(draftOf(saved))
}

export function expiryOf(text: string): number {
  const days = Number.parseInt(text, 10)
  return Number.isFinite(days) ? Math.min(Math.max(days, 0), 3650) : 0
}
