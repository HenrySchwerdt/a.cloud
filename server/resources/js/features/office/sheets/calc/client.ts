import type { Computed, FromWorker, Input, ToWorker, Window } from './protocol'

export type CalcListener = {
  values: (sheet: number, cells: readonly Computed[]) => void
  formulas: (sheet: number, cells: readonly (readonly [number, number, string])[]) => void
  ready: () => void
  failed: (message: string) => void
}

export type CalcClient = {
  send: (message: ToWorker) => void
  close: () => void
}

export type WorkerFactory = (onMessage: (message: FromWorker) => void) => { post: (message: ToWorker) => void; close: () => void }

export function createCalcClient(factory: WorkerFactory, listener: CalcListener): CalcClient {
  const worker = factory((message) => {
    if (message.t === 'values') listener.values(message.sheet, message.cells)
    else if (message.t === 'formulas') listener.formulas(message.sheet, message.cells)
    else if (message.t === 'ready') listener.ready()
    else listener.failed(message.message)
  })
  return { send: worker.post, close: worker.close }
}

export type { Computed, Input, Window }
