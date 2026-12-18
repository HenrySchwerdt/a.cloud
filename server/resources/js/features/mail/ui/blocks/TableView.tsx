import type { MailLength, MailTable } from '@/types/api'
import { cn } from '@/ui/cn'
import { Table, TableBody, TableCell, TableHead, TableRow } from '@/ui/Table'
import { paintBackground } from './contrast'
import type { BlockEnv } from './env'
import { BlockList } from './BlockList'

function size(length: MailLength | null): string | undefined {
  return length ? `${length.value}${length.percent ? '%' : 'px'}` : undefined
}

export function TableView({ table, env }: { table: MailTable; env: BlockEnv }) {
  const paint = paintBackground(table.background, env.background, env.theme)
  const inner: BlockEnv = { ...env, background: paint.background }
  return (
    <div className="max-w-full overflow-x-auto">
      <Table className={cn('w-auto max-w-full border-collapse', table.border && 'border border-border')} style={{ width: size(table.width), backgroundColor: paint.css }}>
        <TableBody>
          {table.rows.map((row, rowIndex) => (
            <TableRow key={rowIndex} className="border-0 hover:bg-transparent">
              {row.map((cell, cellIndex) => {
                const cellPaint = paintBackground(cell.background, paint.background, env.theme)
                const Cell = cell.header ? TableHead : TableCell
                return (
                  <Cell
                    key={cellIndex}
                    colSpan={cell.colspan}
                    rowSpan={cell.rowspan}
                    className={cn('h-auto align-top text-left whitespace-normal', table.layout || cell.padding !== null ? 'p-0' : 'px-2 py-1', table.border && 'border border-border', cell.header && 'font-semibold')}
                    style={{ width: size(cell.width), backgroundColor: cellPaint.css, padding: cell.padding ?? undefined }}
                  >
                    <BlockList blocks={cell.blocks} env={{ ...inner, background: cellPaint.background }} />
                  </Cell>
                )
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
