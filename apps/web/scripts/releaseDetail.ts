import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import type { Plugin } from 'vite'
import type { DetailAsset } from '../src/raysynapse/detailStock.ts'

/** Only small URLs and bounds enter the main bundle. A flight never
 * fetches distant station geometry just to load a surface environment. */
export function releaseDetail(): Plugin {
  let stock: Promise<string> | undefined
  return {
    name: 'flight:rigid-detail',
    enforce: 'pre',
    apply: (config, env) => env.command === 'build' && env.mode === 'production' && !config.build?.watch,
    configResolved({ root, plugins }) {
      if (plugins.some(p => p.name === 'flight-evidence') && process.env.GRAVITY_PACKAGE_DETAILS !== '1') return
      stock = promisify(execFile)(process.execPath, ['scripts/raysynapse-detail.mjs', '--release'], {
        cwd: root, maxBuffer: 8 * 1024 * 1024,
      }).then(({ stdout }) => stdout)
      void stock.catch(() => {})
    },
    async load(id) {
      if (!stock || !id.endsWith('/raysynapse/detailAssets.ts')) return
      type Packed = Omit<DetailAsset, 'url'> & { name: string; data: string }
      const rows: Packed[] = JSON.parse(await stock)
      const entries = rows.map(({ name, data, ...meta }) => {
        const ref = this.emitFile({ type: 'asset', name: 'detail.meshopt', source: Buffer.from(data, 'base64') })
        return JSON.stringify(name) + ':{...' + JSON.stringify(meta) + ',url:import.meta.ROLLUP_FILE_URL_' + ref + '}'
      })
      return 'export const detailAssets = {' + entries.join(',') + '}'
    },
  }
}
