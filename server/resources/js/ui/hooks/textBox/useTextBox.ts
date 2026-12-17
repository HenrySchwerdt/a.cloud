import { useEffect, useEffectEvent, type RefObject } from 'react'
import { createApi } from './api'
import { buildDom } from './build'
import type { TextBoxOptions } from './types'

export function useTextBox(ref: RefObject<HTMLElement | null>, key: string, options: TextBoxOptions): void {
  const latest = useEffectEvent(() => options)
  useEffect(() => {
    const root = ref.current
    if (!root) return
    const initial = latest()
    buildDom(root, initial.paragraphs)
    const api = createApi(root, { bulletMarker: initial.bulletMarker, bulletSizePx: initial.bulletSizePx, onChange: () => latest().onChange() })
    initial.onApi(api)
    root.focus()
    const selection = document.getSelection()
    selection?.selectAllChildren(root)
    if (!initial.selectAll) selection?.collapseToEnd()
    return () => {
      latest().onApi(null)
      api.dispose()
    }
  }, [ref, key])
}
