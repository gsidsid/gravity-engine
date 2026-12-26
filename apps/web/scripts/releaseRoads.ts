import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'
import type { Plugin } from 'vite'
import { approaches, siteFor, worldFor } from '../src/sandbox/simulation/worlds.ts'
import { packRoads } from '../src/sandbox/simulation/roadEncoding.ts'

/** Bake the three landing sites with the WASM that ships in this release.
 * The flight and land workers import the manifest. Vite hashes each plan and
 * rewrites its reference in each worker alongside the hashed WASM URL. */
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
        plans.push(`${JSON.stringify(key)}:{url:import.meta.ROLLUP_FILE_URL_${ref},digest:'${digest}'}`)
      }
      return 'export default {' + plans.join(',') + '}'
    },
  }
}
