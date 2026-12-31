import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import type { Plugin } from 'vite'
import type { SpeciesStock } from '../src/sandbox/genesis/habitStock.ts'
import type { SprigAsset } from '../src/sandbox/genesis/sprigStock.ts'
import type { DetailAsset } from '../src/raysynapse/detailStock.ts'
import type { TerminalStock } from '../src/raysynapse/terminalStock.ts'
import type { VesselAsset } from '../src/sandbox/vessel/stock.ts'

/** Only small URLs and bounds enter the main bundle. A flight never
 * fetches distant station geometry just to load a surface environment. */
export function releaseDetail(): Plugin {
  type Packed = Omit<DetailAsset, 'url'> & { name: string; data: string }
  type Vessel = Omit<VesselAsset, 'url'> & { data: string }
  type Sprigs = Omit<SprigAsset, 'url'> & { data: string }
  type Terminal = Omit<TerminalStock, 'url'> & { data: string }
  let stock: Promise<{
    rows: Packed[]; species: SpeciesStock; vessel: Vessel; sprigs: Sprigs; terminals: Record<string, Terminal>
  }> | undefined
  return {
    name: 'flight:detail',
    enforce: 'pre',
    apply: (config, env) => env.command === 'build' && env.mode === 'production' && !config.build?.watch,
    configResolved({ root, plugins }) {
      if (plugins.some(p => p.name === 'flight-evidence') && process.env.GRAVITY_PACKAGE_DETAILS !== '1') return
      stock = promisify(execFile)(process.execPath, ['scripts/raysynapse-detail.mjs', '--release'], {
        cwd: root, maxBuffer: 12 * 1024 * 1024,
      }).then(({ stdout }) => JSON.parse(stdout))
      void stock.catch(() => {})
    },
    async load(id) {
      if (!stock) return
      // Only the forest worker imports the species profiles. Bare sites
      // incur no additional network request or synchronous decode.
      if (id.endsWith('/genesis/habitStock.ts'))
        return 'export const speciesStock = ' + JSON.stringify((await stock).species)
      if (id.endsWith('/genesis/sprigAsset.ts')) {
        const { data, ...meta } = (await stock).sprigs
        const ref = this.emitFile({ type: 'asset', name: 'sprigs.bin', source: Buffer.from(data, 'base64') })
        return 'export const sprigAsset = {...' + JSON.stringify(meta) + ',url:import.meta.ROLLUP_FILE_URL_' + ref + '}'
      }
      if (id.endsWith('/vessel/stockAsset.ts')) {
        const { data, ...meta } = (await stock).vessel
        // A binary MIME type keeps servers from treating the already
        // compressed archive as text and gzipping it again at launch.
        const ref = this.emitFile({ type: 'asset', name: 'kestrel.bin', source: Buffer.from(data, 'base64') })
        return 'export const vesselAsset = {...' + JSON.stringify(meta) + ',url:import.meta.ROLLUP_FILE_URL_' + ref + '}'
      }
      if (id.endsWith('/raysynapse/terminalAssets.ts')) {
        const urls = Object.entries((await stock).terminals).map(([theme, { data, ...meta }]) => {
          const ref = this.emitFile({ type: 'asset', name: 'terminal-' + theme + '.bin', source: Buffer.from(data, 'base64') })
          return JSON.stringify(theme) + ':{...' + JSON.stringify(meta) + ',url:import.meta.ROLLUP_FILE_URL_' + ref + '}'
        })
        return 'export const terminalAssets = {' + urls.join(',') + '}'
      }
      if (!id.endsWith('/raysynapse/detailAssets.ts')) return
      const { rows } = await stock
      const entries = rows.map(({ name, data, ...meta }) => {
        const ref = this.emitFile({ type: 'asset', name: 'detail.meshopt', source: Buffer.from(data, 'base64') })
        return JSON.stringify(name) + ':{...' + JSON.stringify(meta) + ',url:import.meta.ROLLUP_FILE_URL_' + ref + '}'
      })
      return 'export const detailAssets = {' + entries.join(',') + '}'
    },
  }
}
