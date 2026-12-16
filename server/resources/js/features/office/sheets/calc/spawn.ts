import type { FromWorker, ToWorker } from './protocol'

export function spawnCalcWorker(onMessage: (message: FromWorker) => void) {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = (event: MessageEvent<FromWorker>) => onMessage(event.data)
  return { post: (message: ToWorker) => worker.postMessage(message), close: () => worker.terminate() }
}
