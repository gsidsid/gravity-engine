// node scripts/flight-study/wood-order.mjs FOREST_ROUTE_DIRECTORY OUTPUT.json
// Force the emergency card preview at each measured pose. Compare every ID,
// including order. No browser, publication, worker timing or GPU claims.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import { initSync, landscape_share, ground_seat } from '../../src/pkg/gravity.js'
import { goTo } from '../../src/sandbox/simulation/body.ts'
import { worldFor } from '../../src/sandbox/simulation/worlds.ts'
import { initialSurvey, launchParameters } from '../../src/sandbox/simulation/launch.ts'
import { seating, unpack, unseat } from '../../src/sandbox/simulation/survey.ts'
import { grid } from '../../src/sandbox/land/field.ts'
import { groundOf } from '../../src/sandbox/land/groundwork.ts'
import { scatter } from '../../src/sandbox/land/scatter.ts'
import { look, grain } from '../../src/sandbox/view/detail.ts'
import { forms } from '../../src/sandbox/view/forms.ts'
import { grown, natives, spread, wooded } from '../../src/sandbox/genesis/natives.ts'
import { ahead, frameEdges, glance, groups, misses, order, reedSpan, shrubSpan, turn } from '../../src/sandbox/genesis/order.ts'

const [dir, out] = process.argv.slice(2)
assert.ok(dir && out)
const routes = ['timed', 'zoom'].map(mode => {
  const route = JSON.parse(readFileSync(join(dir, mode + '.json')))
  assert.ok(route.mode === mode && route.query === 'forest&day=7' && route.frames.length && !route.errors.length)
  return route
})
initSync({ module: readFileSync('src/pkg/gravity_bg.wasm') })
const { setup } = launchParameters('flight=' + routes[0].query)
const world = worldFor(setup), key = JSON.stringify(world), at = initialSurvey(setup)
goTo(world)
const land = groundOf(world, unpack(landscape_share(key, 0, 1, ...at)), at)
const { step, half, rows } = seating
land.seat = { step, ...unseat(ground_seat(key, step / 8, half, 0, rows, ...at)) }
const { patches } = scatter(land, grid(land).climate)
let n = 0
const first = patches.map(p => { const i = n; n += p.trees.length / 8; return i })
assert.ok(n > 0 && n < 2 ** 24)
const places = new Float32Array(n * 4), spans = new Uint8Array(n)
patches.forEach(({ trees: a, bank }, i) => {
  for (let k = 0; k < a.length; k += 8) {
    const id = first[i] + k / 8, s = a[k+7], h = a[k+3]
    for (let c = 0; c < 4; c++) places[4 * id + c] = a[k + c]
    if (!wooded(s, h)) {
      if (s >= grown && natives[s]?.tree === false) spans[id] = shrubSpan(h, spread[s])
      else if (bank?.[k/8]) spans[id] = reedSpan(bank[k/8])
    }
  }
})
const far = 3900, bounds = groups(places), a = new Float32Array(n), b = new Float32Array(n)
const bytes = (ids, count) => Buffer.from(ids.buffer, ids.byteOffset, count * 4)

// Only the exact threshold in each monotone span range matters to a stand.
// One lazily allocated scratch list per stand. Never retain a camera matrix,
// old stand order, or an entry across charts. A cache hit copies in native code.
function preview(cache, { x, y, z, pixel, edges }, ids) {
  const ranges = new Float64Array(256)
  ranges[0] = Infinity
  const metres = 1 / (8 * forms.shrub.forms[1].until * pixel)
  for (let i = 1; i < 192; i++) ranges[i] = (Math.max(47, i * metres) + ahead + 1) ** 2
  for (let i = 192; i < 256; i++) ranges[i] = (64 * (i - 191) + ahead + 1) ** 2
  function cutoff(d2, lo, hi) {
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (d2 <= ranges[mid]) hi = mid
      else lo = mid + 1
    }
    return lo
  }
  const near = []
  patches.forEach((s, i) => {
    const dx = s.x - x, dy = (s.yMax + s.yMin) / 2 - y, dz = s.z - z
    const d = Math.hypot(dx, dy, dz), h = s.yMax - s.yMin
    const reach = Math.hypot(272, h / 2 + 60) + ahead
    if (d - reach > far || misses(edges, dx, dy, dz, reach + turn * (d + reach) + 2.5 * h + 48)) return
    near.push({ i, d })
  })
  near.sort((a, b) => a.d - b.d)
  let count = 0
  for (const { i } of near) {
    const s = patches[i]
    const d2 = Math.max(0, Math.abs(s.x - x) - 192) ** 2 + Math.max(0, Math.abs(s.z - z) - 192) ** 2
    const tag = cutoff(d2, 1, 192) * 257 + cutoff(d2, 192, 256)
    const slot = cache[i] ??= { data: new Float32Array(s.trees.length / 8) }
    if (slot.tag !== tag) {
      const end = first[i] + slot.data.length
      let k = 0
      for (let id = first[i]; id < end; id++) {
        slot.data[k] = id
        k += Number(d2 <= ranges[spans[id]])
      }
      slot.ids = slot.data.subarray(0, k)
      slot.tag = tag
    }
    ids.set(slot.ids, count)
    count += slot.ids.length
  }
  return count
}
function pose(row) {
  const { view, projection, observer: [x, y, z], fov, output } = row
  const edges = frameEdges(Matrix.FromArray(view).multiply(Matrix.FromArray(projection)).m)
  assert.ok(edges && Number.isFinite(x+y+z) && row.survey === 0 && output[1] > 0 && fov > 0)
  look(fov, output[1])
  // All these perspective views take the four-edge branch, ignoring cone.
  return { x, y, z, gaze: { x: -view[2], y: -view[6], z: -view[10] }, cone: 1, edges, pixel: grain() / 1.125 }
}
const stats = values => {
  const a = values.slice().sort((a,b) => a - b)
  return { mean: a.reduce((sum,v) => sum+v, 0) / a.length, p50: a[a.length >> 1], p95: a[Math.ceil(.95*a.length)-1] }
}
function run({ mode, frames }) {
  const eyes = frames.map(pose)
  const cold = [], times = [[], []], probes = []
  for (let round = 0; round < 3; round++) {
    const cache = []
    for (let i = 0; i < frames.length; i++) {
      const eye = eyes[i], row = frames[i]
      let ref, trial
      for (const k of (round+i) % 2 ? [0,1] : [1,0]) {
        const t = performance.now()
        if (k) trial = preview(cache, eye, b)
        else ref = glance(patches, first, eye, far, a, spans)
        const ms = performance.now() - t
        if (!i) cold.push({ round, k, ms })
        else if (round) times[k].push(ms)
      }
      assert.equal(ref, trial)
      assert.equal(Buffer.compare(bytes(a, ref), bytes(b, trial)), 0)
      if (!round) {
        const sorted = i % 6 ? undefined : order(places, eye, far, spans, bounds).length
        probes.push({ i, actual: row.woods.drawn, sorting: row.woods.sorting, preview: ref, sorted })
      }
    }
    if (!round) console.log(mode, 'reserved bytes', cache.reduce((m,v) => m + v.data.byteLength, 0))
  }
  const checked = probes.filter(p => p.sorted != null)
  const summary = { mode, exact: frames.length * 3, ms: times.map(stats),
    samePreviewCount: probes.filter(p => p.actual === p.preview).length,
    actual: stats(checked.map(p => p.actual)), preview: stats(checked.map(p => p.preview)),
    ordered: stats(checked.map(p => p.sorted)) }
  console.log(summary)
  return { summary, firstMs: cold, probes }
}
console.log({ at, stands: patches.length, n })
writeFileSync(out, JSON.stringify({ at, stands: patches.length, n, routes: routes.map(run),
  limits: 'Generated launch survey, same recorded camera. Every pose forces a new preview. Equal count alone does not identify the in-game list. Ordered counts are same-view references without passage prediction. Two measured passes after one warm pass, fresh cache each pass, first pose recorded separately. Times are Node CPU only, reference then candidate in summary. No GPU or end-to-end claims.' }, null, 2), { flag: 'wx' })
