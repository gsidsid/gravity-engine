import { dirname, resolve } from 'node:path'
import type { Plugin } from 'vite'

// Keep module workers in the same Rollup graph. An isolated worker build
// would retransmit world tables, wasm bindings and geometry code already
// imported by flight or one of the other workers.
const spawn = /new Worker\(\s*new URL\(\s*['"]([./][^'"]+\.worker\.ts)['"],\s*import\.meta\.url\s*\)/g

export function workerEntries(): Plugin {
  return {
    name: 'flight:worker-entries',
    apply: 'build',
    enforce: 'pre',
    transform(source, id) {
      if (!id.endsWith('.ts') && !id.endsWith('.tsx')) return
      if (!source.includes('.worker.ts')) return
      return source.replace(spawn, (_, path) => {
        const ref = this.emitFile({ type: 'chunk', id: resolve(dirname(id), path) })
        return 'new Worker(import.meta.ROLLUP_FILE_URL_' + ref
      })
    },
  }
}
