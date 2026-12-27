import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { promisify } from 'node:util'
import type { Plugin } from 'vite'
import { cityPackages } from './prepareCities.ts'

const checksum = (data: Buffer) => createHash('sha256').update(data).digest('base64')
const themes = ['ice', 'badlands', 'alpine'] as const
type Manifest = { sources: Record<string, string>, files: Record<string, string> }

function existing(root: string) {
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
      const name = 'elevations-' + theme + '.bin'
      const data = read(dir + name), digest = checksum(data)
      if (book.files[theme] !== digest) return
      files.push({ name, theme, data, digest, path: dir + name })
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
  if (existsSync(resolve(root, 'scripts/city-atlases.mjs')) && !existing(root))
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
      let files = existing(root)
      if (!files && bake) {
        await draw(root)
        files = existing(root)
        if (!files) throw Error('City elevation package did not match its survey sources.')
      }
      if (!files) return
      const plans = files.map(({ name, theme, data, digest, path }) => {
        const url = build ? 'import.meta.ROLLUP_FILE_URL_' + this.emitFile({ type: 'asset', name, source: data })
          : JSON.stringify('/' + path + '?v=' + encodeURIComponent(digest))
        return theme + ':{url:' + url + ',digest:' + JSON.stringify(digest) + '}'
      })
      return 'export default {' + plans.join(',') + '}'
    },
  }
}
