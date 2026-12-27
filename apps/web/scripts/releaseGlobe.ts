import {createHash, randomUUID} from 'node:crypto'
import {existsSync, mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs'
import {dirname, resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import type {Plugin} from 'vite'
import {firstWidth} from '../src/sandbox/aloft/first.ts'
import {grain} from '../src/sandbox/aloft/tiles.ts'
import {homeSeed} from '../src/sandbox/simulation/home.ts'

const digest = (pixels: Uint8Array) => createHash('sha256').update(pixels).digest('hex')

/** Bake the first complete orbital chart with the release's own generator.
 * A development server can serve a matching bake without ever waiting on it. */
export function releaseGlobe(): Plugin {
  let build = false
  return {
    name: 'flight:release-globe',
    enforce: 'pre',
    configResolved(config) {
      build = config.command === 'build' && !config.build.watch
    },
    async load(id) {
      if (!id.endsWith('/sandbox/aloft/firstPlan.ts')) return
      const root = resolve(dirname(id), '../../..')
      const js = resolve(root, 'src/pkg/gravity.js')
      const wasm = resolve(root, 'src/pkg/gravity_bg.wasm')
      if (!existsSync(js) || !existsSync(wasm)) return
      const module = readFileSync(wasm)
      const key = JSON.stringify({theme:'meadow', seed:homeSeed, port:false, globe:true})
      const revision = createHash('sha256').update(key).update(String(firstWidth))
        .update(readFileSync(js)).update(module).digest('hex')
      const dir = resolve(root, 'artifacts/globe')
      const file = resolve(dir, 'first.bin'), book = resolve(dir, 'first.json')
      let pixels: Uint8Array | undefined
      try {
        const record = JSON.parse(readFileSync(book, 'utf8'))
        if (record.revision === revision) {
          const bytes = readFileSync(file)
          if (bytes.length === firstWidth ** 2 / 2 * grain && digest(bytes) === record.digest) pixels = bytes
        }
      } catch {
        // The local cache may not exist yet.
      }
      if (!pixels) {
        if (!build) return
        const api = await import(pathToFileURL(js).href + '?' + revision) as typeof import('../src/pkg/gravity.js')
        api.initSync({module})
        pixels = api.planet_rows(key, firstWidth, 0, firstWidth / 2)
        if (pixels.length !== firstWidth ** 2 / 2 * grain) throw Error('Incomplete home planet chart')
        try {
          mkdirSync(dir, {recursive:true})
          for (const [name, data] of [[file, pixels], [book, JSON.stringify({revision, digest:digest(pixels)})]] as const) {
            const temp = name + '.' + randomUUID()
            writeFileSync(temp, data)
            renameSync(temp, name)
          }
        } catch {
          // Read-only builds can still emit the asset.
        }
      }
      const url = build
        ? 'import.meta.ROLLUP_FILE_URL_' + this.emitFile({type:'asset', name:'globe.bin', source:pixels})
        : JSON.stringify('/artifacts/globe/first.bin?v=' + revision)
      return `export default {seed:${homeSeed},width:${firstWidth},url:${url}}`
    },
  }
}
