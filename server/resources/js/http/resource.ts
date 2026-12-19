import { use, useSyncExternalStore } from 'react'

const MAX_ENTRIES = 64

export class ResourceCache<T> {
  private readonly entries = new Map<string, Promise<T>>()
  private readonly values = new Map<string, T>()
  private readonly listeners = new Set<() => void>()
  private revision = 0

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getRevision = (): number => this.revision

  private trim(): void {
    while (this.entries.size > MAX_ENTRIES) {
      const oldest = this.entries.keys().next().value
      if (oldest === undefined) break
      this.entries.delete(oldest)
      this.values.delete(oldest)
    }
  }

  promise(key: string, load: () => Promise<T>, _revision = 0): Promise<T> {
    const existing = this.entries.get(key)
    if (existing) {
      this.entries.delete(key)
      this.entries.set(key, existing)
      return existing
    }
    const created = load()
    created.then(
      (value) => {
        this.values.set(key, value)
        this.bump()
      },
      () => this.entries.delete(key),
    )
    this.entries.set(key, created)
    this.trim()
    return created
  }

  update(key: string, change: (current: T) => T): void {
    const current = this.values.get(key)
    if (current === undefined) return
    const next = change(current)
    const settled = Object.assign(Promise.resolve(next), { status: 'fulfilled', value: next })
    this.entries.set(key, settled)
    this.values.set(key, next)
    this.bump()
  }

  peek(key: string, _revision = 0): T | undefined {
    return this.values.get(key)
  }

  private bump(): void {
    this.revision += 1
    this.listeners.forEach((listener) => listener())
  }

  invalidate(key?: string): void {
    if (key === undefined) {
      this.entries.clear()
      this.values.clear()
    } else {
      this.entries.delete(key)
      this.values.delete(key)
    }
    this.bump()
  }
}

export function useResource<T>(cache: ResourceCache<T>, key: string, load: () => Promise<T>): T {
  const revision = useSyncExternalStore(cache.subscribe, cache.getRevision, cache.getRevision)
  return use(cache.promise(key, load, revision))
}
