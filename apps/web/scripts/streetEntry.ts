import { dirname, resolve } from 'node:path'
import type { Plugin } from 'vite'

// The same building generators run in our city and in the geometry worker.
// Emit both entries together so their pure ES modules can share a chunk.
export function streetEntry(): Plugin {
  return {
    name: 'flight:street-entry',
    apply: 'build',
    enforce: 'pre',
    load(id) {
      if (!id.endsWith('/sandbox/view/streetWorker.ts')) return
      const worker = resolve(dirname(id), 'streetModels.worker.ts')
      const ref = this.emitFile({ type: 'chunk', id: worker })
      return `export const streetWorker = () => new Worker(import.meta.ROLLUP_FILE_URL_${ref}, {type:'module'})`
    },
  }
}
