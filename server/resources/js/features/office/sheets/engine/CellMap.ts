import { MAX_COLUMNS } from './addr'

const BLOCK_ROWS = 32
const BLOCK_SPAN = BLOCK_ROWS * MAX_COLUMNS

type Blocks<V> = ReadonlyMap<number, ReadonlyMap<number, V>>

const blockOf = (key: number): number => Math.floor(key / BLOCK_SPAN)

export class CellMap<V> implements ReadonlyMap<number, V> {
  private constructor(private readonly blocks: Blocks<V>, readonly size: number) {}

  static empty<V>(): CellMap<V> {
    return new CellMap<V>(new Map(), 0)
  }

  static from<V>(entries: Iterable<readonly [number, V]>): CellMap<V> {
    const blocks = new Map<number, Map<number, V>>()
    let size = 0
    for (const [key, value] of entries) {
      const index = blockOf(key)
      let block = blocks.get(index)
      if (!block) blocks.set(index, (block = new Map()))
      if (!block.has(key)) size += 1
      block.set(key, value)
    }
    return new CellMap(blocks, size)
  }

  with(changes: Iterable<readonly [number, V | null]>): CellMap<V> {
    const touched = new Map<number, Map<number, V>>()
    let size = this.size
    for (const [key, value] of changes) {
      const index = blockOf(key)
      let block = touched.get(index)
      if (!block) {
        if (value === null && !this.has(key)) continue
        touched.set(index, (block = new Map(this.blocks.get(index))))
      }
      const had = block.has(key)
      if (value === null) {
        if (had) size -= 1
        block.delete(key)
      } else {
        if (!had) size += 1
        block.set(key, value)
      }
    }
    if (!touched.size) return this
    const blocks = new Map(this.blocks)
    for (const [index, block] of touched) {
      if (block.size) blocks.set(index, block)
      else blocks.delete(index)
    }
    return new CellMap(blocks, size)
  }

  sharesBlockWith(other: CellMap<V>, key: number): boolean {
    const index = blockOf(key)
    return this.blocks.get(index) === other.blocks.get(index)
  }

  get(key: number): V | undefined {
    return this.blocks.get(blockOf(key))?.get(key)
  }

  has(key: number): boolean {
    return this.blocks.get(blockOf(key))?.has(key) ?? false
  }

  *entries(): MapIterator<[number, V]> {
    for (const block of this.blocks.values()) yield* block.entries()
  }

  *keys(): MapIterator<number> {
    for (const block of this.blocks.values()) yield* block.keys()
  }

  *values(): MapIterator<V> {
    for (const block of this.blocks.values()) yield* block.values()
  }

  forEach(callback: (value: V, key: number, map: ReadonlyMap<number, V>) => void, thisArg?: unknown): void {
    for (const [key, value] of this.entries()) callback.call(thisArg, value, key, this)
  }

  [Symbol.iterator](): MapIterator<[number, V]> {
    return this.entries()
  }
}
