export function streetWorker() {
  return new Worker(new URL('./streetModels.worker.ts', import.meta.url), { type: 'module' })
}
