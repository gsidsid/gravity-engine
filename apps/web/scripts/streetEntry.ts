import { dirname, resolve } from 'node:path'
import type { Plugin } from 'vite'

// The same building generators run in our city and in its geometry workers.
// Emit their entries together so their pure ES modules can share chunks.
export function streetEntry(): Plugin {
  return {
    name: 'flight:street-entry',
    apply: 'build',
    enforce: 'pre',
    load(id) {
      const worker = (name: string, path: string) => {
        const ref = this.emitFile({ type: 'chunk', id: resolve(dirname(id), path) })
        return `export const ${name} = () => new Worker(import.meta.ROLLUP_FILE_URL_${ref}, {type:'module'})\n`
      }
      if (id.endsWith('/sandbox/view/streetWorker.ts')) return worker('streetWorker', 'streetModels.worker.ts')
      if (id.endsWith('/sandbox/port/skylineWorker.ts')) return worker('skylineWorker', 'skyline.worker.ts')
    },
  }
}
