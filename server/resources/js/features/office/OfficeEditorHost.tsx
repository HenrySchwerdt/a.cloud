import { lazy, Suspense } from 'react'
import { PlatformContext } from './commands/platform'
import type { DocsChange, DocsModel } from './docs/model'
import type { OfficeSession } from './session'

const DocsEditor = lazy(() => import('./docs/DocsEditor'))

export type OfficeEditorHostProps = { kind: 'docs'; session: OfficeSession<DocsModel, DocsChange>; apple: boolean }

function Editor(props: OfficeEditorHostProps) {
  switch (props.kind) {
    case 'docs':
      return <DocsEditor session={props.session} />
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
