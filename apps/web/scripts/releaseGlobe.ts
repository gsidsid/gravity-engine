import {createHash, randomUUID} from 'node:crypto'
import {existsSync, mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs'
import {dirname, resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import type {Plugin} from 'vite'
import {firstWidth, weatherWidth} from '../src/sandbox/aloft/first.ts'
import {chartBytes} from '../src/sandbox/aloft/chartBytes.ts'
import {grain} from '../src/sandbox/aloft/tiles.ts'
import {homeSeed} from '../src/sandbox/simulation/home.ts'

const digest = (pixels: Uint8Array) => createHash('sha256').update(pixels).digest('hex')

/** Bake the home globe and its first weather with the same generator as
 * flight. Development can serve a matching bake without waiting on it. */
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
      const revision = createHash('sha256').update('chart-delta-v1').update(key).update([firstWidth, weatherWidth].join(','))
        .update(readFileSync(js)).update(module).digest('hex')
      const dir = resolve(root, 'artifacts/globe')
      const file = resolve(dir, 'first.bin'), sky = resolve(dir, 'weather.bin'), book = resolve(dir, 'first.json')
      const landBytes = firstWidth ** 2 / 2 * grain, skyBytes = weatherWidth ** 2 * 2
      let pixels: Uint8Array | undefined, weather: Uint8Array | undefined
      try {
        const record = JSON.parse(readFileSync(book, 'utf8'))
        if (record.revision === revision) {
          const land = readFileSync(file), clouds = readFileSync(sky)
          if (land.length === landBytes && digest(land) === record.digest) pixels = land
          if (clouds.length === skyBytes && digest(clouds) === record.weather) weather = clouds
        }
      } catch {
        // The local cache may not exist yet.
      }
      if (!pixels || !weather) {
        if (!build) return
        const api = await import(pathToFileURL(js).href + '?' + revision) as typeof import('../src/pkg/gravity.js')
        api.initSync({module})
        pixels ??= chartBytes(api.planet_rows(key, firstWidth, 0, firstWidth / 2), firstWidth, grain, true)
        weather ??= chartBytes(api.planet_sky(key, weatherWidth, 0, weatherWidth / 2, 0), weatherWidth, 4, true)
        if (pixels.length !== landBytes || weather.length !== skyBytes) throw Error('Incomplete home planet chart')
        try {
          mkdirSync(dir, {recursive:true})
          const record = JSON.stringify({revision, digest:digest(pixels), weather:digest(weather)})
          for (const [name, data] of [[file, pixels], [sky, weather], [book, record]] as const) {
            const temp = name + '.' + randomUUID()
            writeFileSync(temp, data)
            renameSync(temp, name)
          }
        } catch {
          // Read-only builds can still emit the assets.
        }
      }
      const url = (name: string, source: Uint8Array, path: string) => build
        ? 'import.meta.ROLLUP_FILE_URL_' + this.emitFile({type:'asset', name, source})
        : JSON.stringify('/artifacts/globe/' + path + '?v=' + revision)
      const relief = url('globe.bin', pixels, 'first.bin'), clouds = url('weather.bin', weather, 'weather.bin')
      return `export default {seed:${homeSeed},width:${firstWidth},url:${relief},sky:{width:${weatherWidth},url:${clouds}}}`
    },
  }
}
