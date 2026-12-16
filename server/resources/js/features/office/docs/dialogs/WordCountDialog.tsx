import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import type { DocsEngine } from '../engine/DocsEngine'
import { countRange } from '../stats'

type Props = { engine: DocsEngine; onClose: () => void }

export function WordCountDialog({ engine, onClose }: Props) {
  const t = useT()
  const doc = engine.currentDoc()
  const { from, to, empty } = engine.getState().selection
  const whole = countRange(doc, 0, doc.content.size)
  const part = empty ? null : countRange(doc, from, to)
  const rows: { label: string; value: (stats: typeof whole) => number }[] = [
    { label: t('office.count.words'), value: (stats) => stats.words },
    { label: t('office.count.characters'), value: (stats) => stats.characters },
    { label: t('office.count.charactersNoSpaces'), value: (stats) => stats.charactersWithoutSpaces },
  ]
  const lines = [{ label: t('office.count.pages'), whole: engine.getPages(), part: null }, ...rows.map((row) => ({ label: row.label, whole: row.value(whole), part: part ? row.value(part) : null }))]
  const format = new Intl.NumberFormat()
  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={t('office.count.title')}
      width={400}
      actions={
        <Button variant="filled" onClick={onClose}>
          {t('office.common.close')}
        </Button>
      }
    >
      <dl className="m-0 grid gap-2 text-base">
        <div className="flex gap-6 text-xs text-muted-foreground">
          <span className="flex-1" />
          <span className="w-20 text-right">{t('office.count.document')}</span>
          {part ? <span className="w-20 text-right">{t('office.count.selection')}</span> : null}
        </div>
        {lines.map((line) => (
          <div key={line.label} className="flex gap-6">
            <dt className="flex-1">{line.label}</dt>
            <dd className="m-0 w-20 text-right">{format.format(line.whole)}</dd>
            {part ? <dd className="m-0 w-20 text-right">{line.part === null ? null : format.format(line.part)}</dd> : null}
          </div>
        ))}
      </dl>
    </Dialog>
  )
}
