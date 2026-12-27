// node --test apps/web/tests/nearby-port.test.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { initSync } from '../src/pkg/gravity.js'
import { neighborOf } from '../src/sandbox/view/neighbor.ts'
import { goTo } from '../src/sandbox/simulation/body.ts'
import { between } from '../src/sandbox/simulation/stations.ts'
import { siteFor, worldFor } from '../src/sandbox/simulation/worlds.ts'
import { crew } from '../src/sandbox/view/crew.ts'
import { seating } from '../src/sandbox/simulation/survey.ts'
import { outline } from '../src/sandbox/view/outline.ts'

const port = worldFor({ mission: 'snowport', ...siteFor('snowport') })
const [lat, lon] = port.place
const town = worldFor({ mission: 'dune', globe: true, place: [lat - 450_000, lon + 125_000] })
// At this planet's 1,000 km radius the old 5.5° test point (96 km)
// is inside the expanded province. Beyond 8.3° the site is out of range.
const rim = worldFor({ mission: 'dune', globe: true, place: [lat - 5_500_000, lon] })
const far = worldFor({ mission: 'dune', globe: true, place: [lat - 9_000_000, lon] })

test('nearby Frost uses its own layout, origin and orientation even from a different biome', () => {
  goTo(town)
  assert(town.town && !town.port)
  const site = neighborOf(town, town)
  assert(!site.home)
  assert.equal(site.world.theme, 'ice')
  assert.deepEqual(site.world.place, port.place)
  const to = between(port.place, town.place)
  assert.deepEqual([site.x, site.z], to(0, 0))
  assert(Math.hypot(site.x, site.z) > 7500)
  const [x, z] = to(100, 0)
  assert(Math.hypot(x - site.x - 100 * site.cos, z - site.z - 100 * site.sin) < 0.02)
  assert(neighborOf(town, port).home)
  assert(!neighborOf(town, { ...port, place: [lat - 500, lon] }).home)
  assert.deepEqual(neighborOf(rim, port).world.place, port.place)
  assert.equal(neighborOf(far, port), undefined)
  assert.equal(neighborOf(port, port), undefined)
})

test('the real ground worker reuses its decoded port plan and leaves remote ground empty', async (t) => {
  initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
  const before = globalThis.self
  let resolve
  const worker = { postMessage: (reply) => resolve(reply) }
  globalThis.self = worker
  t.after(() => {
    if (before === undefined) delete globalThis.self
    else globalThis.self = before
  })
  await import('../src/sandbox/view/landscape.worker.ts')
  const axis = Float64Array.of(-20, 0, 20)
  const data = {
    east: axis,
    south: axis,
    vertices: new Float32Array(4 * 9),
    biomes: new Float32Array(8 * 9),
    soils: new Uint8Array(12 * 9),
    wind: [0, 0],
    waves: [],
    sea: 0,
  }
  async function ground(world) {
    const promise = new Promise((done) => {
      resolve = done
    })
    await worker.onmessage({ data: { kind: 'ground', world, data } })
    const response = await promise
    assert.equal(response.kind, 'ground', response.message)
    return response
  }
  const first = await ground(town)
  assert(first.nearby.central.length > 220)
  assert(first.nearby.districts.length > 0)
  const site = neighborOf(town, town)
  assert.equal(site.land(first.nearby).districts, first.nearby.districts)
  assert.equal(site.land(first.nearby).theme, 'ice')
  const blocks = outline(first.nearby, site.world.theme)
  assert(blocks.arrivals.length && blocks.districts.length && blocks.terminal.length)
  const again = await ground(town)
  assert.equal(
    first.nearby,
    again.nearby,
    'The original decoded plan should be reused before message cloning',
  )
  assert.deepEqual(first.geometry.position, again.geometry.position)
  assert.equal((await ground(far)).nearby, undefined)
})

test('the neighboring survey accompanies the correct assembled bands without local traffic or stale placement', async (t) => {
  const before = globalThis.Worker,
    plan = { districts: [], roads: [], central: [], base: 180 }
  let groundJobs = 0
  globalThis.Worker = class {
    postMessage(q) {
      let response
      if (q.kind === 'terrain')
        response = {
          kind: q.kind,
          part: q.part,
          data: {
            east: new Float64Array(2),
            vertices: new Float32Array(),
            biomes: new Float32Array(),
            soils: new Uint8Array(),
          },
        }
      else if (q.kind === 'seat')
        response = {
          kind: q.kind,
          from: q.from,
          heights: new Float32Array((q.end - q.from) * seating.rows),
          cover: new Uint8Array(),
        }
      else if (q.kind === 'ground') {
        groundJobs++
        response = { kind: q.kind, geometry: {}, nearby: q.world.town ? plan : undefined }
      } else if (q.kind === 'paint') response = { kind: q.kind, paint: {} }
      else if (q.kind === 'tile') response = { kind: q.kind, tile: q.tile, data: {} }
      if (response) queueMicrotask(() => this.onmessage({ data: response }))
    }
    terminate() {}
  }
  const received = []
  const team = crew(town, (r) => received.push(r), assert.fail)
  t.after(() => {
    team.dispose()
    if (before === undefined) delete globalThis.Worker
    else globalThis.Worker = before
  })
  await new Promise((done) => setImmediate(done))
  team.move([0, 0], far)
  await new Promise((done) => setImmediate(done))
  const views = received.filter((r) => r.kind === 'terrain')
  assert.equal(groundJobs, 2)
  assert.equal(views.length, 2)
  assert.equal(views[0].data.nearby, plan)
  assert.equal(views[0].data.site, undefined)
  assert.equal(views[0].data.flights, undefined)
  assert.equal(views[1].data.nearby, undefined)
})
