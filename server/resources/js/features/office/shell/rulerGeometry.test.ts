import { describe, expect, test } from 'vitest'
import { CM_PX, rulerTicks, tickPath } from './rulerGeometry'

describe('rulerTicks', () => {
  test('labels full centimetres on both sides of zero', () => {
    const ticks = rulerTicks(0, CM_PX * 4, CM_PX * 2, CM_PX)
    const labels = ticks.filter((tick) => tick.label !== null).map((tick) => tick.label)
    expect(labels).toEqual([2, 1, 0, 1, 2])
  })

  test('has eight steps per centimetre, drawing halves and quarters', () => {
    const ticks = rulerTicks(0, CM_PX, 0, CM_PX)
    expect(ticks).toHaveLength(9)
    expect(ticks.map((tick) => tick.length)).toEqual([0, 0, 4, 0, 7, 0, 4, 0, 0])
  })

  test('draws no path for labelled steps', () => {
    expect(tickPath(rulerTicks(0, 0, 0, CM_PX), 18)).toBe('')
  })
})
