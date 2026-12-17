import type { MailLength, MailTable } from '@/types/api'
import { cn } from '@/ui/shadcn/utils'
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
      <table className={cn('max-w-full border-collapse', table.border && 'border border-border')} style={{ width: size(table.width), backgroundColor: paint.css }}>
        <tbody>
          {table.rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, cellIndex) => {
                const cellPaint = paintBackground(cell.background, paint.background, env.theme)
                const Tag = cell.header ? 'th' : 'td'
                return (
                  <Tag
                    key={cellIndex}
                    colSpan={cell.colspan}
                    rowSpan={cell.rowspan}
                    className={cn('align-top text-left', table.layout || cell.padding !== null ? 'p-0' : 'px-2 py-1', table.border && 'border border-border', cell.header && 'font-semibold')}
                    style={{ width: size(cell.width), backgroundColor: cellPaint.css, padding: cell.padding ?? undefined }}
                  >
                    <BlockList blocks={cell.blocks} env={{ ...inner, background: cellPaint.background }} />
                  </Tag>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
