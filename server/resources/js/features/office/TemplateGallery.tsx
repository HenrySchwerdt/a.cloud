import { useState } from 'react'
import { router } from '@inertiajs/react'
import { FileTextIcon, PresentationIcon, SheetIcon } from 'lucide-react'
import { useT } from '@/i18n'
import { useLocale } from '@/i18n/locale'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { PanelTabs } from '@/ui/PanelTabs'
import { templateGroups, templateImage, templateLabel, type TemplateId, type TemplateKind } from './templateCatalog'
import { officeTemplates } from './light'

type Props = { parentId: number | null; onClose: () => void }

export function TemplateGallery({ parentId, onClose }: Props) {
  const t = useT()
  const locale = useLocale()
  const [kind, setKind] = useState<TemplateKind>('document')
  const tabs = officeTemplates.map((entry) => ({ id: entry.id, label: t(entry.label) }))
  const current = officeTemplates.find((entry) => entry.id === kind)
  const Icon = kind === 'document' ? FileTextIcon : kind === 'spreadsheet' ? SheetIcon : PresentationIcon

  const create = (id?: TemplateId) => {
    const name = id ? t(templateLabel(id)) : current ? t(current.title) : t('shell.new.document')
    router.post('/office', { parentId, kind, name, ...(id ? { template: `${id}-${locale}` } : {}) }, { onSuccess: onClose })
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }} title={t('shell.template.title')} closeLabel={t('common.close')} width={960}>
      <div className="flex min-h-0 flex-col gap-4">
        <PanelTabs value={kind} tabs={tabs} onChange={(value) => { if (value === 'document' || value === 'spreadsheet' || value === 'presentation') setKind(value) }} />
        <div className="grid grid-cols-2 gap-3 overflow-y-auto p-1 sm:grid-cols-3 lg:grid-cols-4">
          <Button variant="text" className="h-auto! min-w-0 overflow-hidden flex-col items-stretch gap-2 whitespace-normal rounded-md border border-border p-2 text-left hover:border-primary" onClick={() => create()}>
            <span className="grid aspect-4/3 place-items-center rounded-sm bg-muted text-muted-foreground"><Icon className="size-8" /></span>
            <span className="truncate px-1 text-sm font-medium">{t('shell.template.blank')}</span>
          </Button>
          {templateGroups[kind].map((id) => (
            <Button key={id} variant="text" className="h-auto! min-w-0 overflow-hidden flex-col items-stretch gap-2 whitespace-normal rounded-md border border-border p-2 text-left hover:border-primary" onClick={() => create(id)}>
              <span className="grid aspect-4/3 w-full items-center overflow-hidden rounded-sm border border-border bg-muted"><img src={templateImage(id, locale)} alt="" className={kind === 'document' ? 'aspect-4/3 w-full object-cover object-top' : 'w-full'} /></span>
              <span className="truncate px-1 text-sm font-medium">{t(templateLabel(id))}</span>
            </Button>
          ))}
        </div>
      </div>
    </Dialog>
  )
}
