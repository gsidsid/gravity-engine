// Run from apps/web. A port uses its own colour charts and the fixed
// dimensions of each design. No world seed or sunlight is baked into them.
import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { existsSync, readFileSync, mkdirSync, writeFileSync, renameSync } from 'node:fs'
import { relative } from 'node:path'
import { createHash, randomUUID } from 'node:crypto'

const inputs = new Set(['scripts/city-atlases.mjs'])
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name)) name += existsSync(new URL(name + '.ts', context.parentURL)) ? '.ts' : '/index.ts'
    }
    return next(name, context)
  },
  load(url, context, next) {
    if (url.startsWith('file:') && url.includes('/src/sandbox/')) {
      inputs.add(relative(process.cwd(), fileURLToPath(url)))
      if (url.endsWith('.json'))
        return { format: 'module', shortCircuit: true, source: 'export default ' + readFileSync(new URL(url), 'utf8') }
    }
    return next(url, context)
  },
})
const { dimensions } = await import('../src/sandbox/urban/chart.ts')
const { familyLimit } = await import('../src/sandbox/urban/estates/ledger.ts')
const { album } = await import('../src/sandbox/urban/daylight/roofs.ts')
const { roofline } = await import('../src/sandbox/urban/horizon.ts')
const { cutPromenades } = await import('../src/sandbox/urban/moorings.ts')
const { hallFor } = await import('../src/sandbox/citykit/showrooms/survey.ts')
const { isConstruction } = await import('../src/sandbox/citykit/buildsites/survey.ts')
hooks.deregister()

const digest = bytes => createHash('sha256').update(bytes).digest('base64')
const sources = Object.fromEntries([...inputs].sort().map(path => [path, digest(readFileSync(path))]))
const dir = 'artifacts/port-packages/'
mkdirSync(dir, { recursive: true })
function publish(name, data) {
  const staging = dir + name + '.' + randomUUID()
  writeFileSync(staging, data)
  renameSync(staging, dir + name)
}

const files = {}
for (const theme of ['ice', 'badlands', 'alpine']) {
  const sheet = album(), views = []
  for (let f = 0; f < familyLimit; f++) {
    // Landmark structures keep their full near profile in the distance.
    if ((f >= 9 && f <= 15) || (f >= 46 && f <= 51)) continue
    for (let k = 0; k < 4; k++) {
      const size = dimensions(f, f >= 82 && f < 90 ? 0 : k)
      if (!size || hallFor(f, k) || isConstruction(f, k)) continue
      const [u, v, h] = size
      views[f * 4 + k] = roofline(theme, f, k, u, v, h, sheet)
    }
  }
  const plans = { profiles: views, docks: cutPromenades(theme) }
  const data = gzipSync(Buffer.concat([sheet, Buffer.from(JSON.stringify(plans))]), { level: 6 })
  files[theme] = digest(data)
  console.log('Baked', theme, views.filter(Boolean).length, 'skyline profiles, bytes', data.byteLength)
  publish('elevations-' + theme + '.bin', data)
}
publish('elevations.json', JSON.stringify({ sources, files }))
