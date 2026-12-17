function parse<T>(text: string): T {
  const value: T = JSON.parse(text)
  return value
}

export class WindowCache {
  private texts = new Map<string, string>()
  private fetching = new Set<string>()

  set(key: string, text: string): void {
    this.texts.set(key, text)
  }

  keys(): string[] {
    return [...this.texts.keys()]
  }

  read<T>(query: unknown, observed: number, load: (key: string) => Promise<unknown>, done: () => void): T | null {
    const key = JSON.stringify(query)
    if (observed >= 0 && !this.texts.has(key) && !this.fetching.has(key)) {
      this.fetching.add(key)
      void load(key).then(
        () => {
          this.fetching.delete(key)
          done()
        },
        () => this.fetching.delete(key),
      )
    }
    const text = this.texts.get(key)
    return text === undefined ? null : parse<T>(text)
  }
}
