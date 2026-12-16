import { useRef, useState } from 'react'
import { useT } from '@/i18n'
import { failureText } from '@/i18n/serverErrors'

export function useAsk<T>() {
  const t = useT()
  const latest = useRef(0)
  const [result, setResult] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  async function ask(task: () => Promise<T>): Promise<void> {
    const mine = ++latest.current
    setBusy(true)
    setError(null)
    try {
      const found = await task()
      if (mine === latest.current) setResult(found)
    } catch (failure) {
      if (mine === latest.current) {
        setResult(null)
        setError(failureText(t, failure))
      }
    } finally {
      if (mine === latest.current) setBusy(false)
    }
  }
  const reset = () => {
    latest.current += 1
    setResult(null)
    setError(null)
    setBusy(false)
  }
  return { result, error, busy, ask, reset }
}
