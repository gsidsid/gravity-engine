import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { gzipSync } from 'node:zlib'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/') && name.startsWith('.')) {
      if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
      if (!name.endsWith('.ts')) name += existsSync(new URL(name + '.ts', context.parentURL)) ? '.ts' : '/index.ts'
    }
    return next(name, context)
  },
})
const { Works } = await import('../src/sandbox/port/kit.ts')
const { dimensions } = await import('../src/sandbox/urban/chart.ts')
const { roofline, silhouette } = await import('../src/sandbox/urban/horizon.ts')
const { album } = await import('../src/sandbox/urban/daylight/roofs.ts')
const { cutPromenades, moorings } = await import('../src/sandbox/urban/moorings.ts')
const { readElevations } = await import('../src/sandbox/view/elevations.ts')
const { districtSteps } = await import('../src/sandbox/citykit/orbits/land.ts')
const { orbitSteps, orbits } = await import('../src/sandbox/citykit/orbits/survey.ts')
hooks.deregister()

for (const [theme, family, variant] of [['ice', 16, 0], ['alpine', 52, 0], ['badlands', 82, 3]]) {
  test(theme + ' roof and four elevations reconstruct the exact live silhouette and shadow volumes', async () => {
    const live = new Works(), loaded = new Works(), actual = [], expected = []
    const paper = album(), reference = album(), profiles = []
    const args = [theme, family, variant, ...dimensions(family, 0)]
    silhouette(live, ...args, expected, reference)
    const id = 4 * family + variant
    profiles[id] = roofline(...args, paper)
    assert.ok(paper.some(v => v))
    const plans = { profiles, docks: cutPromenades(theme) }
    const data = gzipSync(Buffer.concat([paper, Buffer.from(JSON.stringify(plans))]))
    const url = 'data:application/octet-stream;base64,' + data.toString('base64')
    const digest = createHash('sha256').update(data).digest('base64')
    const controller = new AbortController()
    assert.equal(await readElevations(theme, { url, digest: 'stale' }, controller.signal), undefined)
    const book = await readElevations(theme, { url, digest }, controller.signal)
    assert.equal(book.theme, theme)
    assert.equal(Buffer.compare(book.paper, reference), 0)
    silhouette(loaded, ...args, actual, book.paper, book.profiles[id])
    assert.deepEqual(actual, expected)
    assert.deepEqual(loaded.g.content(), live.g.content())
    assert.deepEqual(loaded.g.idx, live.g.idx)
    const dock = variant + 1
    const fromPackage = new Works(), fromPlan = new Works()
    moorings(fromPackage, theme, dock, false, book.docks[dock])
    moorings(fromPlan, theme, dock, false)
    assert.deepEqual(fromPackage.g.content(), fromPlan.g.content())
    assert.deepEqual(fromPackage.g.idx, fromPlan.g.idx)
    assert.deepEqual(fromPackage.uniforms, fromPlan.uniforms)
  })
}

test('the belt survey can yield and rejoin a completed collision survey without publishing a partial plan', () => {
  const wards = Array.from({ length: 1800 }, (_, i) => [6000 + (i % 40) * 90, Math.floor(i / 40) * 90, 30, 30, 100, 50, 1, 0, 0, 0, 1, i])
  const city = { wards, houses: [[0, 0, 12, 12, 20, 0, 0, 0]], walks: [], motorways: [[[6000, 155, 0, 1, 2], [6270, 155, 0, 4, 2]]] }
  const district = districtSteps(city)
  assert.equal(district.next().done, false)
  district.return()
  const inFlight = orbitSteps(city)
  assert.equal(inFlight.next().done, false)
  const synchronous = orbits(city)
  let piece = inFlight.next()
  while (!piece.done) piece = inFlight.next()
  assert.equal(piece.value, synchronous)
  assert.equal(orbits(city), synchronous)
})
