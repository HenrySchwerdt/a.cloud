export class Axis {
  private overrides = new Map<number, number>()
  private sorted: number[] = []
  private prefix: number[] = []

  constructor(readonly base: number, sizes?: ReadonlyMap<number, number>) {
    if (sizes) for (const [index, size] of sizes) this.overrides.set(index, size)
    this.rebuild()
  }

  private rebuild() {
    this.sorted = [...this.overrides.keys()].sort((a, b) => a - b)
    let sum = 0
    this.prefix = this.sorted.map((index) => (sum += (this.overrides.get(index) ?? this.base) - this.base))
  }

  size(index: number): number {
    return this.overrides.get(index) ?? this.base
  }

  with(index: number, size: number): Axis {
    const next = new Axis(this.base, this.overrides)
    next.overrides.set(index, size)
    next.rebuild()
    return next
  }

  sizes(): ReadonlyMap<number, number> {
    return this.overrides
  }

  private countBefore(index: number): number {
    let low = 0
    let high = this.sorted.length
    while (low < high) {
      const mid = (low + high) >> 1
      if ((this.sorted[mid] ?? 0) < index) low = mid + 1
      else high = mid
    }
    return low
  }

  offset(index: number): number {
    const before = this.countBefore(index)
    return index * this.base + (before > 0 ? (this.prefix[before - 1] ?? 0) : 0)
  }

  total(count: number): number {
    return this.offset(count)
  }

  indexAt(position: number): number {
    if (position < 0) return 0
    let low = 0
    let high = Math.floor(position / Math.max(1, this.base)) + this.sorted.length + 1
    while (low < high) {
      const mid = (low + high) >> 1
      if (this.offset(mid + 1) <= position) low = mid + 1
      else high = mid
    }
    return low
  }
}
