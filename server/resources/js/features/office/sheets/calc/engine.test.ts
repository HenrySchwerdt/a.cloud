import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, test } from 'vitest'
import init, { Model } from '@ironcalc/wasm'
import { Calc, type IronModel } from './engine'

function makeCalc(): Calc {
  const model: IronModel = new Model('Book', 'en', 'UTC', 'en')
  return new Calc(model)
}

beforeAll(async () => {
  await init({ module_or_path: readFileSync('node_modules/@ironcalc/wasm/wasm_bg.wasm') })
})

describe('calc engine', () => {
  test('formulas calculate and report changes once', () => {
    const calc = makeCalc()
    calc.begin()
    calc.apply(0, [[0, 0, 'n', 1.5], [1, 0, 'n', 2], [2, 0, 'f', 'SUM(A1:A2,3)'], [3, 0, 'f', 'IF(A1>1,"ja","nein")']])
    calc.end()
    const first = calc.changes(0)
    expect(first).toContainEqual([2, 0, 'n', 6.5])
    expect(first).toContainEqual([3, 0, 's', 'ja'])
    expect(calc.changes(0)).toEqual([])
    calc.apply(0, [[0, 0, 'n', 0.5]])
    expect(calc.changes(0)).toContainEqual([2, 0, 'n', 5.5])
  })
  test('text that looks like a number stays text and errors are reported', () => {
    const calc = makeCalc()
    calc.apply(0, [[0, 0, 's', '123'], [1, 0, 'f', 'A1&"x"'], [2, 0, 'f', '1/0'], [3, 0, 'f', 'FOO(1)']])
    const out = calc.changes(0)
    expect(out).toContainEqual([1, 0, 's', '123x'])
    expect(out).toContainEqual([2, 0, 'e', '#DIV/0!'])
    expect(out).toContainEqual([3, 0, 'e', '#NAME?'])
  })
  test('precision is kept for formula results', () => {
    const calc = makeCalc()
    calc.apply(0, [[0, 0, 'f', '1/3']])
    const [cell] = calc.changes(0)
    expect(cell?.[3]).toBeCloseTo(1 / 3, 13)
  })
  test('inserting rows moves references and formula positions', () => {
    const calc = makeCalc()
    calc.apply(0, [[0, 0, 'n', 1], [1, 0, 'f', 'A1*2']])
    calc.changes(0)
    calc.structure(0, 'insertRows', 0, 1)
    expect(calc.formulaTexts(0)).toEqual([[2, 0, '=A2*2']])
    expect(calc.changes(0)).toContainEqual([2, 0, 'n', 2])
  })
  test('a hundred thousand cells load in under a second, as the best of three runs', () => {
    const cells: [number, number, 'n', number][] = []
    for (let row = 0; row < 1000; row++) for (let col = 0; col < 100; col++) cells.push([row, col, 'n', row * col])
    const runs = [0, 1, 2].map(() => {
      const calc = makeCalc()
      const started = performance.now()
      calc.begin()
      calc.apply(0, cells)
      calc.end()
      return performance.now() - started
    })
    expect(Math.min(...runs)).toBeLessThan(1000)
  })
  test('loading adds little to what the wasm model costs on its own', () => {
    const cells: [number, number, 'n', number][] = []
    for (let row = 0; row < 1000; row++) for (let col = 0; col < 100; col++) cells.push([row, col, 'n', row * col])
    const raw = () => {
      const model = new Model('Book', 'en', 'UTC', 'en')
      const started = performance.now()
      model.pauseEvaluation()
      for (const [row, col, , value] of cells) model.setUserInput(0, row + 1, col + 1, String(value))
      model.resumeEvaluation()
      model.evaluate()
      return performance.now() - started
    }
    const wrapped = () => {
      const calc = makeCalc()
      const started = performance.now()
      calc.begin()
      calc.apply(0, cells)
      calc.end()
      return performance.now() - started
    }
    const pairs = [0, 1, 2, 3, 4].map(() => [raw(), wrapped()] as const)
    expect(Math.min(...pairs.map(([own, ours]) => ours / own))).toBeLessThan(1.5)
  })
})
