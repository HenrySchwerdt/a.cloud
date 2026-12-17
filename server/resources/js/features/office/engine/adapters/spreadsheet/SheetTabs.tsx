import { useState } from 'react'
import { PlusIcon } from 'lucide-react'
import { useT } from '@/i18n'
import { ToolbarButton } from '@/ui/kit'
import { Input } from '@/ui/shadcn/input'
import { Tabs, TabsList, TabsTrigger } from '@/ui/shadcn/tabs'
import type { EngineSession } from '@/ui/editor/engine/session'
import { runCommand } from '@/ui/editor/model/run'
import type { GridView } from './types'

export function SheetTabs({ session, view, readOnly }: { session: EngineSession; view: GridView; readOnly: boolean }) {
  const t = useT()
  const [renaming, setRenaming] = useState<number | null>(null)
  const [name, setName] = useState('')
  return (
    <div data-testid="sheet-tabs" className="flex h-dense items-center gap-1 border-t border-border bg-sidebar px-2">
      <Tabs value={String(view.sheet)} onValueChange={(value) => runCommand(session, 'sheet.activate', { sheet: Number(value) })} className="min-w-0 flex-1">
        <TabsList aria-label={t('office.grid.sheets')} className="h-dense">
          {view.sheets.map((sheet, index) =>
            !sheet.visible ? null : renaming === index ? (
              <Input
                key={index}
                autoFocus
                aria-label={t('office.grid.renameSheet')}
                className="h-6 w-28 px-1 text-sm"
                value={name}
                onChange={(event) => setName(event.target.value)}
                onBlur={() => setRenaming(null)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') setRenaming(null)
                  if (event.key === 'Enter' && name.trim()) {
                    runCommand(session, 'sheet.rename', { sheet: index, name: name.trim() })
                    setRenaming(null)
                  }
                }}
              />
            ) : (
              <TabsTrigger
                key={index}
                value={String(index)}
                data-testid={`sheet-tab-${index}`}
                className="h-dense"
                onDoubleClick={() => {
                  if (readOnly) return
                  setName(sheet.name)
                  setRenaming(index)
                }}
              >
                {sheet.tabColor ? <span aria-hidden className="mr-1.5 size-2 rounded-sm" style={{ backgroundColor: sheet.tabColor }} /> : null}
                {sheet.name}
              </TabsTrigger>
            ),
          )}
        </TabsList>
      </Tabs>
      <ToolbarButton label={t('office.grid.addSheet')} icon={<PlusIcon className="size-4" />} disabled={readOnly} onClick={() => runCommand(session, 'home.insertSheet', {})} />
    </div>
  )
}
