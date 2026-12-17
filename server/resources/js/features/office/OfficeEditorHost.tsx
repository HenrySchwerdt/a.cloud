import { lazy, Suspense } from 'react'
import { PlatformContext } from './commands/platform'
import type { SheetsChange, SheetsModel } from './sheets/model'
import type { OfficeSession } from './session'

const SheetsEditor = lazy(() => import('./sheets/SheetsEditor'))

export type OfficeEditorHostProps =
  | { kind: 'sheets'; session: OfficeSession<SheetsModel, SheetsChange>; apple: boolean }

function Editor(props: OfficeEditorHostProps) {
  switch (props.kind) {
    case 'sheets':
      return <SheetsEditor session={props.session} />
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
