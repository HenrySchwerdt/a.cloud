import { useSyncExternalStore, type Dispatch } from 'react'
import { useT } from '@/i18n'
import { cn } from '@/ui/shadcn/utils'
import type { DocsEngine } from './engine/DocsEngine'
import { mountReadOnly, withPageNumbers } from './engine/bandViews'
import { loadHeaderNode, pickHeader, variantFor } from './model/headerDoc'
import { HeaderFooterEditor } from './HeaderFooterEditor'
import { PX_PER_PT } from './schema/units'
import type { HeaderFooter } from './wire'
import type { HfTarget, UiAction } from './uiState'

type Props = { engine: DocsEngine; index: number; total: number; editable: boolean; hf: HfTarget | null; dispatch: Dispatch<UiAction> }

function StaticBand({ engine, header, index, total }: { engine: DocsEngine; header: HeaderFooter; index: number; total: number }) {
  const { schema } = engine.loaded
  const node = withPageNumbers(loadHeaderNode(schema, header.doc), schema, index + 1, total)
  return <div ref={(element) => mountReadOnly(element, node)} />
}

function measureBand(engine: DocsEngine, kind: HeaderFooter['kind'], element: HTMLElement | null): void {
  if (element) engine.extras.setBand(kind, element.offsetHeight / PX_PER_PT)
}

export function PageBands({ engine, index, total, editable, hf, dispatch }: Props) {
  const t = useT()
  const page = useSyncExternalStore(engine.subscribe, engine.getPage, engine.getPage)
  const headers = useSyncExternalStore(engine.subscribe, engine.extras.getHeaders, engine.extras.getHeaders)
  const band = (kind: HeaderFooter['kind']) => {
    const found = pickHeader(headers, kind, index)
    const variant = variantFor(headers, index)
    const editing = hf !== null && hf.kind === kind && hf.page === index
    const label = t('office.hf.area', { kind: t(kind === 'header' ? 'office.hf.header' : 'office.hf.footer'), page: index + 1 })
    const distance = (kind === 'header' ? page.margin.top : page.margin.bottom) / 2
    const style = { [kind === 'header' ? 'top' : 'bottom']: distance * PX_PER_PT, left: page.margin.left * PX_PER_PT, right: page.margin.right * PX_PER_PT }
    if (!found && !editing) return null
    return (
      <div
        key={kind}
        role="group"
        aria-label={label}
        data-band={kind}
        onDoubleClick={editable ? () => dispatch({ type: 'hf', target: { kind, variant, page: index } }) : undefined}
        className={cn('absolute text-foreground', kind === 'footer' ? 'flex flex-col justify-end' : '', editing ? 'z-2' : '', editable ? 'cursor-text' : '')}
        style={style}
        ref={index === 0 ? (element) => measureBand(engine, kind, element) : undefined}
      >
        {editing && found ? <HeaderFooterEditor key={found.id} engine={engine} header={found} onClose={() => dispatch({ type: 'hf', target: null })} /> : found ? <StaticBand engine={engine} header={found} index={index} total={total} /> : null}
      </div>
    )
  }
  return (
    <>
      {band('header')}
      {band('footer')}
    </>
  )
}
