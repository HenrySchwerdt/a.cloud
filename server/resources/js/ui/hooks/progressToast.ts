import { toast } from 'sonner'

type Cancel = { label: string; run: () => void }

export function showProgress(id: string, label: string, percent: number | null, cancel: Cancel): void {
  toast.loading(percent === null ? label : `${label} ${percent}%`, { id, duration: Infinity, action: { label: cancel.label, onClick: cancel.run } })
}

export function endProgress(id: string): void {
  toast.dismiss(id)
}

export function onEscape(handler: () => void): () => void {
  const listener = (event: KeyboardEvent) => {
    if (event.key === 'Escape') handler()
  }
  document.addEventListener('keydown', listener)
  return () => document.removeEventListener('keydown', listener)
}
