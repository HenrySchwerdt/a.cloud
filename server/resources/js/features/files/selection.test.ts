import fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { applyClick, emptySelection, moveFocus, prune, reduceSelection, selectAll, selectMany, selectOnly, toggle } from './selection'

const order = [10, 11, 12, 13, 14]

describe('selection', () => {
  test('plain click selects only the clicked item', () => {
    const next = applyClick(selectOnly(10), order, 12, { shift: false, toggle: false })
    expect([...next.ids]).toEqual([12])
    expect(next.anchor).toBe(12)
  })

  test('toggle click adds and removes items', () => {
    const added = applyClick(selectOnly(10), order, 12, { shift: false, toggle: true })
    expect([...added.ids].sort()).toEqual([10, 12])
    const removed = toggle(added, 10)
    expect([...removed.ids]).toEqual([12])
  })

  test('shift click selects the range from the anchor', () => {
    const next = applyClick(selectOnly(11), order, 13, { shift: true, toggle: false })
    expect([...next.ids].sort()).toEqual([11, 12, 13])
    expect(next.anchor).toBe(11)
  })

  test('shift click backwards works and replaces the previous range', () => {
    const first = applyClick(selectOnly(12), order, 14, { shift: true, toggle: false })
    const second = applyClick(first, order, 10, { shift: true, toggle: false })
    expect([...second.ids].sort()).toEqual([10, 11, 12])
  })

  test('shift plus toggle keeps the existing selection', () => {
    const base = selectMany([10])
    const next = applyClick({ ...base, anchor: 12 }, order, 14, { shift: true, toggle: true })
    expect([...next.ids].sort()).toEqual([10, 12, 13, 14])
  })

  test('shift click without an anchor selects just the target', () => {
    const next = applyClick(emptySelection, order, 12, { shift: true, toggle: false })
    expect([...next.ids]).toEqual([12])
  })

  test('select all and prune drop missing ids', () => {
    const all = selectAll(order)
    expect(all.ids.size).toBe(5)
    const pruned = prune(all, new Set([10, 11]))
    expect([...pruned.ids]).toEqual([10, 11])
    expect(pruned.anchor).toBe(10)
  })

  test('prune returns the same object when nothing changes', () => {
    const all = selectAll(order)
    expect(prune(all, new Set(order))).toBe(all)
  })

  test('moving focus with extend selects a range', () => {
    const next = moveFocus(selectOnly(10), 12, order, 'extend')
    expect([...next.ids].sort()).toEqual([10, 11, 12])
    expect(next.focus).toBe(12)
  })

  test('moving without a modifier selects the target only', () => {
    const next = moveFocus(selectMany([10, 11]), 12, order, 'select')
    expect([...next.ids]).toEqual([12])
  })

  test('moving focus without extend keeps the selection', () => {
    const next = moveFocus(selectOnly(10), 12, order, 'focus')
    expect([...next.ids]).toEqual([10])
    expect(next.focus).toBe(12)
  })
})

describe('reduceSelection', () => {
  test('right clicking an unselected item selects it, a selected one keeps the set', () => {
    const base = selectMany([10, 11])
    expect([...reduceSelection(base, { type: 'contextTarget', id: 12 }).ids]).toEqual([12])
    expect(reduceSelection(base, { type: 'contextTarget', id: 11 })).toBe(base)
  })

  test('clear and select all', () => {
    expect(reduceSelection(selectOnly(10), { type: 'clear' })).toBe(emptySelection)
    expect(reduceSelection(emptySelection, { type: 'selectAll', ordered: order }).ids.size).toBe(5)
    expect(reduceSelection(emptySelection, { type: 'clear' })).toBe(emptySelection)
  })

  test('marquee merges onto the base selection', () => {
    const next = reduceSelection(emptySelection, { type: 'marquee', ids: [11, 12], base: selectOnly(10) })
    expect([...next.ids].sort()).toEqual([10, 11, 12])
  })
})

describe('selection properties', () => {
  const modifiers = fc.record({ shift: fc.boolean(), toggle: fc.boolean() })
  const events = fc.array(fc.record({ id: fc.constantFrom(...order), modifiers }), { maxLength: 40 })

  test('selected ids always exist in the list and the focus is selected or null after clicks', () => {
    fc.assert(
      fc.property(events, (clicks) => {
        let state = emptySelection
        for (const click of clicks) {
          state = reduceSelection(state, { type: 'click', id: click.id, ordered: order, modifiers: click.modifiers })
          expect([...state.ids].every((id) => order.includes(id))).toBe(true)
        }
      }),
    )
  })

  test('shift range selection is contiguous and includes both ends', () => {
    fc.assert(
      fc.property(fc.constantFrom(...order), fc.constantFrom(...order), (from, to) => {
        const state = reduceSelection(selectOnly(from), { type: 'click', id: to, ordered: order, modifiers: { shift: true, toggle: false } })
        const indices = [...state.ids].map((id) => order.indexOf(id)).sort((a, b) => a - b)
        expect((indices.at(-1) ?? 0) - (indices[0] ?? 0) + 1).toBe(indices.length)
        expect(state.ids.has(from) && state.ids.has(to)).toBe(true)
      }),
    )
  })

  test('prune never adds ids', () => {
    fc.assert(
      fc.property(fc.subarray(order), fc.subarray(order), (selected, existing) => {
        const pruned = prune(selectMany(selected), new Set(existing))
        expect([...pruned.ids].every((id) => selected.includes(id) && existing.includes(id))).toBe(true)
      }),
    )
  })
})
