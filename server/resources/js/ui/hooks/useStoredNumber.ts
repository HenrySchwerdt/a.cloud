import { useState } from 'react'

function read(key: string, fallback: number, min: number, max: number): number {
  try {
    const value = Number(localStorage.getItem(key))
    return value >= min && value <= max ? value : fallback
  } catch {
    return fallback
  }
}

export function useStoredNumber(key: string, fallback: number, min: number, max: number): [number, (next: number) => void] {
  const [value, setValue] = useState(() => read(key, fallback, min, max))
  const update = (next: number) => {
    const clamped = Math.min(max, Math.max(min, Math.round(next)))
    setValue(clamped)
    try {
      localStorage.setItem(key, String(clamped))
    } catch {
      return
    }
  }
  return [value, update]
}
