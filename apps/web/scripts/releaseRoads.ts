import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'
import type { Plugin } from 'vite'
import { approaches, siteFor, worldFor } from '../src/sandbox/simulation/worlds.ts'
import { packRoads } from '../src/sandbox/simulation/roadEncoding.ts'

/** Bake the three landing sites with the WASM that ships in this release.
 * The flight worker requests only the active port. Its terrain workers share
 * the same signed-off cuts and need neither the full city nor its contacts. */
export function releaseRoads(): Plugin {
  return {
    name: 'flight:release-roads',
    enforce: 'pre',
    apply: (config, env) => {
      const release = process.env.npm_lifecycle_event === 'build' && !process.env.CI
      const bake = process.env.GRAVITY_PACKAGE_ROADS ?? (release ? '1' : '0')
      return (
        bake === '1' && env.command === 'build' && env.mode === 'production' && !config.build?.watch
      )
    },
    async load(id) {
      if (!id.endsWith('/sandbox/simulation/releasePlans.ts')) return
      const pkg = resolve(dirname(id), '../../pkg')
      const js = resolve(pkg, 'gravity.js')
      const wasm = resolve(pkg, 'gravity_bg.wasm')
      if (!existsSync(js) || !existsSync(wasm)) return
      const module = readFileSync(wasm)
      // A process can produce successive releases. Never reuse bindings
      // initialized with a previous binary, even when their paths match.
      const url = pathToFileURL(js)
      url.search = createHash('sha256').update(readFileSync(js)).update(module).digest('hex')
      const api: typeof import('../src/pkg/gravity.js') = await import(url.href)
      api.initSync({ module })
      const plans: string[] = []
      for (const mission of Object.keys(approaches)) {
        const world = worldFor({ mission, ...siteFor(mission) })
        if (!world?.port) continue
        const key = JSON.stringify(world)
        const data = api.planned_roads(key)
        const source = gzipSync(packRoads(data), { level: 9 })
        const digest = createHash('sha256').update(data).digest('base64')
        const ref = this.emitFile({ type: 'asset', name: 'roads-' + world.theme + '.bin', source })
        // Keep the two assets independent. A flight can reuse either one if
        // the other is unavailable. Fingerprint compressed city data before
        // the browser allocates memory for its full collision records.
        const city = gzipSync(api.planned_city(key), { level: 6 })
        const hash = createHash('sha256').update(city).digest('base64')
        const cityRef = this.emitFile({ type: 'asset', name: 'districts-' + world.theme + '.bin', source: city })
        plans.push(
          `${JSON.stringify(key)}:{url:import.meta.ROLLUP_FILE_URL_${ref},digest:'${digest}',` +
          `city:{url:import.meta.ROLLUP_FILE_URL_${cityRef},digest:'${hash}'}}`,
        )
      }
      return 'export default {' + plans.join(',') + '}'
    },
  }
}
