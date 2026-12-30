export function skylineWorker() {
  return new Worker(new URL('./skyline.worker.ts', import.meta.url), { type: 'module' })
}
