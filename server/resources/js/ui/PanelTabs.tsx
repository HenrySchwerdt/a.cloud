import type { ReactNode } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './shadcn/tabs'
import { cn } from './shadcn/utils'

type TabItem = { id: string; label: string; testId?: string; color?: string | null }

type Props = {
  value: string
  tabs: readonly TabItem[]
  onChange: (id: string) => void
  label?: string
  leading?: ReactNode
  compact?: boolean
  bordered?: boolean
  className?: string
  listClassName?: string
  children?: ReactNode
}

export function PanelTabs({ value, tabs, onChange, label, leading, compact = false, bordered = true, className, listClassName, children }: Props) {
  return (
    <Tabs value={value} onValueChange={onChange} className={cn('gap-0', bordered && 'border-b border-border', className)}>
      <TabsList aria-label={label} className={cn('px-2', compact && 'h-dense px-0', listClassName)}>
        {leading}
        {tabs.map((tab) => (
          <TabsTrigger key={tab.id} value={tab.id} data-testid={tab.testId} className={compact ? 'h-dense data-[state=active]:bg-background' : undefined}>
            {tab.color ? <span aria-hidden className="mr-1.5 size-2 rounded-sm" style={{ backgroundColor: tab.color }} /> : null}
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {children}
    </Tabs>
  )
}

export function TabPanel({ value, className, children }: { value: string; className?: string; children: ReactNode }) {
  return (
    <TabsContent value={value} className={cn('flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden', className)}>
      {children}
    </TabsContent>
  )
}

export { Tabs, TabsContent, TabsList, TabsTrigger }
