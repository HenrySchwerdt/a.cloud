import type { ReactNode } from 'react'

type Props = { title: string; description?: string; children: ReactNode }

export function SettingRow({ title, description, children }: Props) {
  return (
    <div data-slot="setting-row" className="flex min-h-row flex-wrap items-center gap-x-4 gap-y-2">
      <div className="min-w-60 flex-1">
        <p className="text-base">{title}</p>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}
