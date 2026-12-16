import { Tabs, TabsList, TabsTrigger } from './shadcn/tabs'

type Props = { value: string; tabs: readonly { id: string; label: string }[]; onChange: (id: string) => void }

export function PanelTabs({ value, tabs, onChange }: Props) {
  return (
    <Tabs value={value} onValueChange={onChange} className="gap-0 border-b border-border">
      <TabsList className="px-2">
        {tabs.map((tab) => (
          <TabsTrigger key={tab.id} value={tab.id}>
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}
