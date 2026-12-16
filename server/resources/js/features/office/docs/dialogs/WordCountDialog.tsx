import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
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
      <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: part ? '1fr auto auto' : '1fr auto', columnGap: 3, rowGap: 1, m: 0 }}>
        <span />
        <Typography variant="caption" color="text.secondary" align="right">
          {t('office.count.document')}
        </Typography>
        {part ? (
          <Typography variant="caption" color="text.secondary" align="right">
            {t('office.count.selection')}
          </Typography>
        ) : null}
        <Typography component="dt">{t('office.count.pages')}</Typography>
        <Typography component="dd" align="right" sx={{ m: 0 }}>
          {format.format(engine.getPages())}
        </Typography>
        {part ? <span /> : null}
        {rows.flatMap((row) => [
          <Typography component="dt" key={`${row.label}-l`}>
            {row.label}
          </Typography>,
          <Typography component="dd" key={`${row.label}-d`} align="right" sx={{ m: 0 }}>
            {format.format(row.value(whole))}
          </Typography>,
          ...(part ? [<Typography component="dd" key={`${row.label}-s`} align="right" sx={{ m: 0 }}>{format.format(row.value(part))}</Typography>] : []),
        ])}
      </Box>
    </Dialog>
  )
}
