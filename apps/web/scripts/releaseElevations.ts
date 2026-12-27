import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { promisify } from 'node:util'
import type { Plugin } from 'vite'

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
      const release = process.env.npm_lifecycle_event === 'build' && !process.env.CI
      bake = build && config.mode === 'production' && !config.build.watch &&
        (process.env.GRAVITY_PACKAGE_ROADS ?? (release ? '1' : '0')) === '1'
    },
    async load(id) {
      if (!id.endsWith('/sandbox/view/atlasPlans.ts')) return
      let files = existing(root)
      if (!files && bake) {
        await promisify(execFile)(process.execPath, ['scripts/city-atlases.mjs'], { cwd: root })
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
