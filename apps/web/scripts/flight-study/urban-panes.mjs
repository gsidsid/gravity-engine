// node scripts/flight-study/urban-panes.mjs [alpine|ice|badlands] [census.json]
// Survey the permanent walls, and optionally the other on-demand models.
// Count each installed geometry once. No occurrence weighting or FPS claim.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { facesOf } from '../../src/sandbox/light/rooms.ts'
import { verticalPanes } from '../../src/sandbox/renderer/profile.ts'

const source = new URL('../../src/sandbox/', import.meta.url).href
const loader = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.startsWith(source)) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|js|json)$/.test(name))
        name += existsSync(new URL(name + '.ts', context.parentURL)) ? '.ts' : '/index.ts'
    }
    return next(name, context)
  },
  load(url, context, next) {
    if (url.startsWith(source) && url.endsWith('.json'))
      return { format: 'module', shortCircuit: true, source: 'export default ' + readFileSync(new URL(url), 'utf8') }
    return next(url, context)
  },
})
const { warmLibrary } = await import(source + 'view/streetWarm.ts')
const { drawStock } = await import(source + 'view/streetStock.ts')
const { roofStudy } = await import(source + 'urban/daylight/relief.ts')
const { prepareWorks } = await import(source + 'port/prepared.ts')
const { finish } = await import(source + 'view/slices.ts')
loader.deregister()

function inspect(model) {
  const { data, panel } = finish(prepareWorks(drawStock(model), false, true))
  const { position, uv, color, normal, indices } = data
  const base = position.byteLength + uv.byteLength + color.byteLength + normal.byteLength +
    indices.byteLength + (panel?.byteLength ?? 0)
  const { faces, edges, rises } = facesOf(position, uv)
  const row = { key: [model.family, model.variant, model.level].join('/'), faces: faces.length,
    vertices: position.length / 3, bytes: base, saved: 0, paneBytes: 0 }
  if (!edges || !rises) return row
  row.paneBytes = edges.byteLength + rises.byteLength
  row.bytes += row.paneBytes
  const compact = edges.slice()
  if (!verticalPanes(uv, faces, compact, rises)) return row
  // Verify lossless decompression, including EVERY empty helper lane.
  for (let i = 0; i < row.vertices; i++) {
    const j = i * 4, k = i * 3
    assert(edges[j] === compact[j] && edges[j + 1] === 0 && edges[j + 2] === compact[j + 2])
    assert(edges[j + 3] === compact[j + 3])
    assert(rises[k] === 0 && rises[k + 1] === compact[j + 1] && rises[k + 2] === 0)
  }
  row.saved = rises.byteLength
  return row
}

function report(theme, group, designs) {
  const results = designs.map(inspect)
  const eligible = results.filter(row => row.saved).sort((a, b) => b.saved - a.saved)
  const total = key => results.reduce((n, row) => n + row[key], 0)
  console.log(JSON.stringify({ theme, group, designs: results.length,
    glazed: results.filter(row => row.faces).length, eligible: eligible.length,
    savedBytes: total('saved'), beforeBytes: total('bytes'), paneBytes: total('paneBytes'),
    fraction: total('saved') / total('bytes'), top: eligible.slice(0, 6),
    rejected: results.filter(row => !row.saved).map(row => row.key) }))
}

const [only, census] = process.argv.slice(2)
for (const theme of only ? [only] : ['alpine', 'ice', 'badlands']) {
  const fixed = [...warmLibrary(theme)].filter(d => 'family' in d)
  report(theme, 'startup', fixed)
  if (census) {
    const rows = JSON.parse(readFileSync(census, 'utf8')).filter(r => r.theme === theme)
    assert(rows.length > 0)
    for (const level of [1, 2]) {
      const designs = rows.filter(r => level === 2 || !(r.family >= 9 && r.family <= 15 && r.family !== 14)
        && !fixed.some(d => d.family === r.family && d.variant === r.variant))
        .map(({ family, variant, landmark, size }) => ({ theme, level, family, variant,
          roof: landmark ? undefined : roofStudy(family, variant, ...size) }))
      report(theme, 'on-demand-' + level, designs)
    }
  }
}
