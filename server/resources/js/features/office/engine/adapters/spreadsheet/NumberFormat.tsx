import { useSyncExternalStore } from 'react'
import { SnowflakeIcon } from 'lucide-react'
import { useT } from '@/i18n'
import { Select, ToolbarButton, type SelectOption } from '@/ui/kit'
import type { AdapterContext } from '@/ui/editor/adapter'
import { runCommand } from '@/ui/editor/model/run'
import { recordOf } from '@/ui/editor/model/formatState'
import { cellName, parseCell } from './model'

const FORMATS = ['General', 'Number', 'Currency', 'Accounting', 'Short Date', 'Long Date', 'Time', 'Percentage', 'Fraction', 'Scientific', 'Text'] as const

type Format = (typeof FORMATS)[number]

function current(code: unknown): Format {
  const known = FORMATS.find((format) => format === code)
  return known ?? 'General'
}

export function NumberFormat({ session, readOnly, format }: AdapterContext) {
  const t = useT()
  const tick = useSyncExternalStore(session.subscribe, session.getTick, session.getTick)
  const style = recordOf(recordOf(format.cell).style)
  const code = recordOf(style.num_fmt).code ?? style.code
  const options: SelectOption<Format>[] = FORMATS.map((value) => ({ value, label: t(`office.grid.format.${value}`) }))
  const frozen = session.window<{ freeze: unknown; active: string }>({ rows: 1, cols: 1 }, tick) ?? { freeze: null, active: 'A1' }
  const cell = parseCell(frozen.active)
  return (
    <>
      <Select label={t('office.grid.numberFormat')} value={current(code)} options={options} width={132} onChange={(value) => !readOnly && runCommand(session, 'home.numberFormat', { format: value })} />
      <ToolbarButton
        label={frozen.freeze ? t('office.grid.unfreeze') : t('office.grid.freeze')}
        icon={<SnowflakeIcon className="size-4" />}
        pressed={Boolean(frozen.freeze)}
        disabled={readOnly}
        onClick={() => runCommand(session, 'view.freezePanes', frozen.freeze || !cell ? {} : { cell: cellName(cell.row, cell.col) })}
      />
    </>
  )
}
