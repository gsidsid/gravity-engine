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
const { warmLibrary, warmLimit } = await import('../src/sandbox/view/streetWarm.ts')
const { drawStock, stockBuffers } = await import('../src/sandbox/view/streetStock.ts')
const { skyKey, writeStreetSky } = await import('../src/sandbox/view/streetSky.ts')
const { bakeVisibility } = await import('../src/sandbox/vessel/occlusion.ts')
const { supplySky } = await import('../src/sandbox/vessel/buffers.ts')
const { prepareWorks } = await import('../src/sandbox/port/prepared.ts')
const { finish } = await import('../src/sandbox/view/slices.ts')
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

// Preserve the precision used by shellBuffers. The sky result first
// enters a Float32 colour buffer, before any height or material factors.
function skyChannel(works) {
  works.fit()
  const { pos, norm, tint } = works.g.content()
  bakeVisibility(pos, works.g.idx, norm, tint, 30)
  const sky = new Float32Array(pos.length / 3)
  for (let i = 0; i < sky.length; i++) sky[i] = tint[4 * i + 3]
  return sky
}

function streetBook(theme) {
  const records = new Map()
  // Replay the actual transfer limit, including terminal and basin parts.
  // The first part which doesn't fit and all later walls use ordinary
  // assembly. Do not ship the prefix already handled by the early worker.
  let bytes = 0
  for (const design of warmLibrary(theme)) {
    const works = drawStock(design)
    const sky = 'family' in design ? skyChannel(works) : undefined
    if (bytes <= warmLimit) {
      supplySky(works.g, sky)
      const part = finish(prepareWorks(works, false, true))
      for (const buffer of stockBuffers(part)) bytes += buffer.byteLength
    }
    if (sky && bytes > warmLimit) records.set(skyKey(design), sky)
  }
  const walls = records.size
  // The full set of level-zero drawings is small and independent of seed.
  // A construction site or showroom keeps its reserved plot dimensions.
  for (let family = 0; family < familyLimit; family++) {
    for (let variant = 0; variant < 4; variant++) {
      const shared = (family >= 82 && family < 90) || hallFor(family, variant) || isConstruction(family, variant)
      if (!dimensions(family, shared ? 0 : variant)) continue
      const design = { family, variant, level: 0, theme }
      records.set(skyKey(design), skyChannel(drawStock(design)))
    }
  }
  const data = gzipSync(Buffer.from(writeStreetSky(theme, records)), { level: 6 })
  console.log('Baked', theme, walls, 'street walls and', records.size - walls, 'profiles, sky bytes', data.length)
  return data
}

const files = {}, skies = {}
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
  const sky = streetBook(theme)
  skies[theme] = digest(sky)
  publish('street-sky-' + theme + '.bin', sky)
}
publish('elevations.json', JSON.stringify({ sources, files, skies }))
