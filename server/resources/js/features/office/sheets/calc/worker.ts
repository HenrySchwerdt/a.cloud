import init, { Model } from '@ironcalc/wasm'
import wasmUrl from '@ironcalc/wasm/wasm_bg.wasm?url'
import { later } from '@/ui/timers'
import { Calc } from './engine'
import { modelArguments } from './localisation'
import type { FromWorker, ToWorker } from './protocol'

const FULL_FLUSH_MS = 250
let calc: Promise<Calc> | null = null
const post = (message: FromWorker) => postMessage(message)

async function boot(locale: 'de' | 'en'): Promise<Calc> {
  await init({ module_or_path: wasmUrl })
  return new Calc(new Model(...modelArguments(locale)), locale)
}

const ready = (locale: 'de' | 'en') => (calc ??= boot(locale))

let cancelFull: (() => void) | null = null

function flush(engine: Calc, all = false) {
  for (const entry of engine.allSheetChanges(all)) post({ t: 'values', sheet: entry.sheet, cells: entry.cells })
}

function flushLater(engine: Calc) {
  cancelFull?.()
  cancelFull = later(() => flush(engine, true), FULL_FLUSH_MS)
}

async function handle(message: ToWorker) {
  const engine = await ready(message.t === 'load' ? message.locale : 'en')
  if (message.t === 'load') {
    engine.begin()
    message.sheets.forEach((sheet, index) => {
      if (index > 0) engine.addSheet(sheet.name)
      else engine.renameSheet(0, sheet.name)
    })
    message.sheets.forEach((sheet, index) => engine.apply(index, sheet.cells))
    engine.end()
    post({ t: 'ready' })
  } else if (message.t === 'set') {
    engine.begin()
    engine.apply(message.sheet, message.cells)
    engine.clear(message.sheet, message.clear)
    engine.end()
  } else if (message.t === 'reset') {
    engine.begin()
    engine.reset(message.sheet, message.cells)
    engine.end()
  } else if (message.t === 'window') engine.setWindow(message.sheet, message.window)
  else if (message.t === 'structure') {
    engine.structure(message.sheet, message.op, message.at, message.count)
    post({ t: 'formulas', sheet: message.sheet, cells: engine.formulaTexts(message.sheet) })
  } else if (message.t === 'addSheet') engine.addSheet(message.name)
  else if (message.t === 'removeSheet') engine.removeSheet(message.sheet)
  else engine.renameSheet(message.sheet, message.name)
  flush(engine)
  flushLater(engine)
}

self.onmessage = (event: MessageEvent<ToWorker>) => {
  handle(event.data).catch((error: unknown) => post({ t: 'failed', message: error instanceof Error ? error.message : String(error) }))
}
