import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import type { Plugin } from 'vite'

// Bake once alongside compilation even on a fresh checkout. Never inline
// geometry in the flight JS or preload stock belonging to another climate.
export function releaseFurniture(): Plugin {
  let stock: Promise<string>
  return {
    name: 'flight:venue-stock',
    enforce: 'pre',
    apply: (config, env) => env.command === 'build' && env.mode === 'production' && !config.build?.watch,
    configResolved({ root }) {
      stock = promisify(execFile)(process.execPath, ['scripts/venue-stock.mjs', '--release'], {
        cwd: root, maxBuffer: 16 * 1024 * 1024,
      }).then(({ stdout }) => stdout)
      // load() surfaces any error when the flight module is included.
      void stock.catch(() => {})
    },
    async load(id) {
      if (!id.endsWith('/streetscape/promenade/release.ts')) return
      const bodies: Record<string, string> = JSON.parse(await stock)
      const urls = Object.entries(bodies).map(([key, body]) => {
        const ref = this.emitFile({ type: 'asset', name: 'venue-' + key + '.bin', source: Buffer.from(body, 'base64') })
        return JSON.stringify(key) + ':import.meta.ROLLUP_FILE_URL_' + ref
      })
      return 'export default {' + urls.join(',') + '}'
    },
  }
}
