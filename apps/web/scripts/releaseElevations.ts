import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { promisify } from 'node:util'
import type { Plugin } from 'vite'
import { cityPackages } from './prepareCities.ts'

const checksum = (data: Buffer) => createHash('sha256').update(data).digest('base64')
const themes = ['ice', 'badlands', 'alpine'] as const
type Manifest = { sources: Record<string, string>, files: Record<string, string>, skies?: Record<string, string> }
type Atlas = { name: string, data: Buffer, path: string, digest: string }

function existing(root: string, requireSky: boolean) {
  const dir = 'artifacts/port-packages/'
  const read = (file: string) => readFileSync(resolve(root, file))
  try {
    const book: Manifest = JSON.parse(read(dir + 'elevations.json').toString())
    if (!book.sources['scripts/city-atlases.mjs']) return
    for (const [file, digest] of Object.entries(book.sources)) {
      if (!/^(scripts\/city-atlases\.mjs|src\/sandbox\/[a-zA-Z0-9_/-]+\.(ts|json|js))$/.test(file)) return
      if (checksum(read(file)) !== digest) return
    }
    const files = []
    for (const theme of themes) {
      const asset = (prefix: string) => {
        const name = prefix + theme + '.bin', path = dir + name
        const data = read(path)
        return { name, data, path, digest: checksum(data) }
      }
      const map = asset('elevations-')
      if (book.files[theme] !== map.digest) return
      // Embedded and watch builds can still use a verified elevation map
      // if the optional sky file hasn't arrived or must be regenerated.
      let sky: Atlas | undefined
      if (book.skies?.[theme] && existsSync(resolve(root, dir + 'street-sky-' + theme + '.bin'))) {
        const file = asset('street-sky-')
        if (file.digest === book.skies[theme]) sky = file
      }
      if (requireSky && !sky) return
      files.push({ theme, map, sky })
    }
    return files
  } catch {
    // Incomplete cache. The raw models still define the same surfaces.
  }
}

const draw = (root: string, signal?: AbortSignal) =>
  promisify(execFile)(process.execPath, ['scripts/city-atlases.mjs'], { cwd: root, signal })

/** Dev can draw skyline profiles alongside the first port survey. A late
 * or missing book leaves the normal live silhouette calculation intact. */
export async function prepareElevations(root: string, signal: AbortSignal) {
  if (existsSync(resolve(root, 'scripts/city-atlases.mjs')) && !existing(root, true))
    await draw(root, signal)
}

/** One colour and relief atlas for each climate. The main page never
 * imports these URLs. Only the active port requests its own asset. */
export function releaseElevations(): Plugin {
  let root = '', build = false, bake = false
  return {
    name: 'flight:city-elevations',
    enforce: 'pre',
    configResolved(config) {
      root = config.root
      build = config.command === 'build'
      bake = build && config.mode === 'production' && !config.build.watch && cityPackages()
    },
    async load(id) {
      if (!id.endsWith('/sandbox/view/atlasPlans.ts')) return
      let files = existing(root, bake)
      if (!files && bake) {
        await draw(root)
        files = existing(root, true)
        if (!files) throw Error('City elevation package did not match its survey sources.')
      }
      if (!files) return
      const fields = ({ name, data, digest, path }: Atlas) => {
        const url = build ? 'import.meta.ROLLUP_FILE_URL_' + this.emitFile({ type: 'asset', name, source: data })
          : JSON.stringify('/' + path + '?v=' + encodeURIComponent(digest))
        return 'url:' + url + ',digest:' + JSON.stringify(digest)
      }
      const plans = files.map(({ theme, map, sky }) =>
        theme + ':{' + fields(map) + (sky ? ',sky:{' + fields(sky) + '}' : '') + '}')
      return 'export default {' + plans.join(',') + '}'
    },
  }
}
