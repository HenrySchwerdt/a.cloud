import { lazy, Suspense } from 'react'
import { PlatformContext } from './commands/platform'
import type { DocsChange, DocsModel } from './docs/model'
import type { SheetsChange, SheetsModel } from './sheets/model'
import type { SlidesChange, SlidesModel } from './slides/model'
import type { OfficeSession } from './session'

const DocsEditor = lazy(() => import('./docs/DocsEditor'))
const SheetsEditor = lazy(() => import('./sheets/SheetsEditor'))
const SlidesEditor = lazy(() => import('./slides/SlidesEditor'))

export type OfficeEditorHostProps =
  | { kind: 'docs'; session: OfficeSession<DocsModel, DocsChange>; apple: boolean }
  | { kind: 'sheets'; session: OfficeSession<SheetsModel, SheetsChange>; apple: boolean }
  | { kind: 'slides'; session: OfficeSession<SlidesModel, SlidesChange>; apple: boolean }

function Editor(props: OfficeEditorHostProps) {
  switch (props.kind) {
    case 'docs':
      return <DocsEditor session={props.session} />
    case 'sheets':
      return <SheetsEditor session={props.session} />
    case 'slides':
      return <SlidesEditor session={props.session} />
  }
}

export function OfficeEditorHost(props: OfficeEditorHostProps) {
  return (
    <PlatformContext value={props.apple}>
      <Suspense fallback={null}>
        <Editor {...props} />
      </Suspense>
    </PlatformContext>
  )
}
