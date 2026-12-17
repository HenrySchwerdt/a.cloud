import { useState, type DragEvent } from 'react'

const PAYLOAD_PREFIX = 'application/x-acloud-'

function typeOf(kind: string): string {
  return `${PAYLOAD_PREFIX}${kind}`
}

export function beginPayloadDrag(event: DragEvent, kind: string, payload: unknown): void {
  event.dataTransfer.effectAllowed = 'move'
  event.dataTransfer.setData(typeOf(kind), JSON.stringify(payload))
  event.dataTransfer.setData('text/plain', kind)
}

export function usePayloadDrop(kind: string, onDrop: (payload: unknown) => void, enabled = true) {
  const [depth, setDepth] = useState(0)
  const accepts = (event: DragEvent) => enabled && event.dataTransfer.types.includes(typeOf(kind))
  return {
    isOver: depth > 0,
    bind: {
      onDragEnter: (event: DragEvent) => {
        if (!accepts(event)) return
        event.preventDefault()
        setDepth((value) => value + 1)
      },
      onDragOver: (event: DragEvent) => {
        if (!accepts(event)) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
      },
      onDragLeave: (event: DragEvent) => {
        if (!accepts(event)) return
        setDepth((value) => Math.max(value - 1, 0))
      },
      onDrop: (event: DragEvent) => {
        if (!accepts(event)) return
        event.preventDefault()
        setDepth(0)
        try {
          onDrop(JSON.parse(event.dataTransfer.getData(typeOf(kind))))
        } catch {
          return
        }
      },
    },
  }
}
