import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, test } from 'vitest'
import init, { Model } from '@ironcalc/wasm'
import { FUNCTION_PAIRS } from '../engine/functionNames'
import { Calc } from './engine'
import { canonicalError, modelArguments, type CalcLocale } from './localisation'

function makeCalc(locale: CalcLocale): Calc {
  return new Calc(new Model(...modelArguments(locale)), locale)
}

beforeAll(async () => {
  await init({ module_or_path: readFileSync('node_modules/@ironcalc/wasm/wasm_bg.wasm') })
})

describe('calc engine in a german sheet', () => {
  test('canonical formulas run through IronCalc with german names, separators and decimal commas', () => {
    const calc = makeCalc('de')
    calc.apply(0, [[0, 0, 'n', 1.5], [1, 0, 'n', 2.25], [2, 0, 'f', 'SUM(A1:A2,0.25)'], [3, 0, 'f', 'IF(A1>1,"ja","nein")'], [4, 0, 'f', 'A1*2.5']])
    const out = calc.changes(0)
    expect(out).toContainEqual([2, 0, 'n', 4])
    expect(out).toContainEqual([3, 0, 's', 'ja'])
    expect(out).toContainEqual([4, 0, 'n', 3.75])
  })

  test('the formula text handed back is canonical again', () => {
    const calc = makeCalc('de')
    calc.apply(0, [[0, 0, 'n', 1], [1, 0, 'f', 'SUM(A1,2.5)']])
    calc.changes(0)
    expect(calc.formulaTexts(0)).toEqual([[1, 0, '=SUM(A1,2.5)']])
    calc.structure(0, 'insertRows', 0, 1)
    expect(calc.formulaTexts(0)).toEqual([[2, 0, '=SUM(A2,2.5)']])
  })

  test('text functions use german month names and formatting', () => {
    const calc = makeCalc('de')
    calc.apply(0, [[0, 0, 'f', 'TEXT(DATE(2024,12,25),"MMMM")'], [1, 0, 'f', '1>0']])
    const out = calc.changes(0)
    expect(out).toContainEqual([0, 0, 's', 'Dezember'])
    expect(out).toContainEqual([1, 0, 'b', true])
  })

  test('errors come back with their canonical names so files keep standard error codes', () => {
    const calc = makeCalc('de')
    calc.apply(0, [[0, 0, 'f', '1+"a"'], [1, 0, 'f', 'NA()'], [2, 0, 'f', 'SQRT(-1)'], [3, 0, 'f', '1/0'], [4, 0, 'f', 'FOO(1)']])
    const out = calc.changes(0)
    expect(out).toContainEqual([0, 0, 'e', '#VALUE!'])
    expect(out).toContainEqual([1, 0, 'e', '#N/A'])
    expect(out).toContainEqual([2, 0, 'e', '#NUM!'])
    expect(out).toContainEqual([3, 0, 'e', '#DIV/0!'])
    expect(out).toContainEqual([4, 0, 'e', '#NAME?'])
  })

  test('precision survives the decimal comma', () => {
    const calc = makeCalc('de')
    calc.apply(0, [[0, 0, 'f', '1/3']])
    expect(calc.changes(0)[0]?.[3]).toBeCloseTo(1 / 3, 13)
  })

  test('an english sheet is unchanged', () => {
    const calc = makeCalc('en')
    calc.apply(0, [[0, 0, 'n', 1.5], [1, 0, 'f', 'SUM(A1,2.5)'], [2, 0, 'f', '1+"a"']])
    const out = calc.changes(0)
    expect(out).toContainEqual([1, 0, 'n', 4])
    expect(out).toContainEqual([2, 0, 'e', '#VALUE!'])
  })

  test('canonicalError leaves unknown codes alone', () => {
    expect(canonicalError('#WERT!')).toBe('#VALUE!')
    expect(canonicalError('#DIV/0!')).toBe('#DIV/0!')
  })

  test('every german function name of the table is a function IronCalc knows in german when it knows the english one', () => {
    const english = makeCalc('en')
    const german = makeCalc('de')
    const unknown = (calc: Calc, name: string) => {
      calc.reset(0, [[0, 0, 'f', `${name}(1)`]])
      return calc.read(0, 0, 0)[3] === '#NAME?'
    }
    const mismatched = FUNCTION_PAIRS.filter(([en]) => unknown(english, en) !== unknown(german, en)).map(([en]) => en)
    expect(mismatched).toEqual([])
  })
})
