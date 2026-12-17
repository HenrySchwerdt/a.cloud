import '../css/app.css'
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { setLocale } from '@/i18n'
import { Button } from '@/ui/shadcn/button'
import { Input } from '@/ui/shadcn/input'
import { SHEET_LABELS } from '@/features/office/engine/labels'
import { spreadsheetAdapter } from '@/features/office/engine/adapters/spreadsheet'
import { EditorHost } from '@/ui/editor/EditorHost'
import { EngineSession } from '@/ui/editor/engine/session'

declare global {
  interface Window {
    savedWorkbook?: number[]
  }
}

function Harness() {
  const [session, setSession] = useState<EngineSession | null>(null)
  const [name, setName] = useState('')
  const open = async (file: File | undefined) => {
    if (!file) return
    setName(file.name)
    setSession(await EngineSession.open('spreadsheet', file.name, new Uint8Array(await file.arrayBuffer())))
  }
  if (!session) return <Input type="file" aria-label="Open workbook" data-testid="open-file" onChange={(event) => void open(event.target.files?.[0])} />
  const save = () => {
    window.savedWorkbook = [...session.save('xlsx')]
  }
  return (
    <div className="h-dvh">
      <EditorHost
        session={session}
        adapter={spreadsheetAdapter}
        readOnly={false}
        label={name}
        labels={SHEET_LABELS}
        actions={<Button data-testid="save-workbook" onClick={save}>{SHEET_LABELS.save}</Button>}
      />
    </div>
  )
}

const params = new URLSearchParams(window.location.search)
document.documentElement.dataset.theme = params.get('theme') === 'dark' ? 'dark' : 'light'
setLocale(params.get('lang') === 'de' ? 'de' : 'en')
const root = document.getElementById('app')
if (root) createRoot(root).render(<Harness />)
