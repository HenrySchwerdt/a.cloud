export const CM_PX = 96 / 2.54
export const SUBDIVISIONS = 8

export type RulerTick = { offset: number; length: number; label: number | null }

export function rulerTicks(from: number, to: number, zero: number, pxPerCm: number): RulerTick[] {
  const step = pxPerCm / SUBDIVISIONS
  const first = Math.ceil((from - zero) / step)
  const last = Math.floor((to - zero) / step)
  const ticks: RulerTick[] = []
  for (let index = first; index <= last; index += 1) {
    const offset = zero + index * step
    if (index % SUBDIVISIONS === 0) ticks.push({ offset, length: 0, label: Math.abs(index / SUBDIVISIONS) })
    else if (index % (SUBDIVISIONS / 2) === 0) ticks.push({ offset, length: 7, label: null })
    else if (index % (SUBDIVISIONS / 4) === 0) ticks.push({ offset, length: 4, label: null })
    else ticks.push({ offset, length: 0, label: null })
  }
  return ticks
}

export function tickPath(ticks: readonly RulerTick[], thickness: number): string {
  return ticks
    .filter((tick) => tick.length > 0)
    .map((tick) => {
      const edge = (thickness - tick.length) / 2
      return `M${tick.offset.toFixed(2)} ${edge.toFixed(1)}v${tick.length}`
    })
    .join('')
}
