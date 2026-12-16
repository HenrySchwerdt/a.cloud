import { useState } from 'react'

export function useInitial<T>(value: T): T {
  const [first] = useState(value)
  return first
}
