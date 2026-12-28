// node scripts/flight-study/thickets.mjs NEW.json [frames/s] [herb range m]
// CPU isolation only. Real procedural planting, controlled survey, no Babylon,
// workers, GL upload, rendering or net FPS measurement. Node 24.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { registerHooks, stripTypeScriptTypes } from 'node:module'
import { advance, finish } from '../../src/sandbox/view/slices.ts'
import { wooded } from '../../src/sandbox/genesis/natives.ts'
import { grain } from '../../src/sandbox/simulation/survey.ts'
import { grid } from '../../src/sandbox/land/field.ts'
import { scatter } from '../../src/sandbox/land/scatter.ts'
import { company } from '../../src/sandbox/land/company.ts'
import { contacts, maskSize, nursery } from '../../src/sandbox/land/groundcover.ts'
import { floorContacts, thickets } from '../../src/sandbox/land/understorey.ts'

// Apply proposals only in the study. A stock nursery replaces the heath
// and shoots layers. floorContacts is their sole remaining consumer, and
// includes only records within 54 m. The full-detail layer's longest
// reach is 43 m for fallen wood. Bounds allow for Float32 storage.
const original = new URL('../../src/sandbox/land/understorey.ts', import.meta.url)
const sourceText = readFileSync(original, 'utf8')
const point = 'const bed = saved ?? tile(i, j, shrubs)'
assert.equal(sourceText.split(point).length, 2)
const footprint = `
          const east = Math.max(0,Math.fround(i*8)-x,x-Math.fround((i+1)*8))
          const south = Math.max(0,Math.fround(j*8)-z,z-Math.fround((j+1)*8))
          const horizontal = east*east+south*south
          if (shrubs && horizontal > 54*54) {
            if (saved) next.set(key, saved)
            continue
          }
`
// A fine tile wholly on one heightfield has a bounded elevation.
// Use all vertices whose triangles could contribute, with 1 m slack.
const vertical = `
          if (!shrubs && data.seat) {
            const { heights, step } = data.seat
            const n = Math.round(Math.sqrt(heights.length))
            const u = (i*8 - (data.at?.[0]??0))/step + (n-1)/2
            const v = (j*8 - (data.at?.[1]??0))/step + (n-1)/2
            const right = Math.ceil(u+8/step), last = Math.ceil(v+8/step)
            if (u >= 0 && v >= 0 && right < n-1 && last < n-1) {
              let low = Infinity, high = -Infinity
              for (let r = Math.floor(v); r <= last; r++) for (let s = Math.floor(u); s <= right; s++) {
                const height = heights[r*n+s]
                low = Math.min(low,height)
                high = Math.max(high,height)
              }
              const gap = Math.max(0,low-y-1,y-high-1)
              if (horizontal+gap*gap > 43*43) {
                if (saved) next.set(key, saved)
                continue
              }
            }
          }
`
const hooks = registerHooks({
  load(url, context, next) {
    if (!url.startsWith(original.href + '?')) return next(url, context)
    const seat = url.endsWith('?seat')
    const source = sourceText.replace(point, footprint + (seat ? vertical : '') + point)
      .replace('if (range > limit * limit ||', 'if ((limit === 91 && a*a+b*b > 54*54) || range > limit * limit ||')
    return { format: 'module', source: stripTypeScriptTypes(source), shortCircuit: true }
  },
})
const builders = { stock: thickets, shade: (await import(original.href + '?shade')).thickets,
  seat: (await import(original.href + '?seat')).thickets }
hooks.deregister()

const out = process.argv[2], rate = Number(process.argv[3] ?? 30), range = Number(process.argv[4] ?? 72)
assert.ok(out && Number.isInteger(rate) && rate >= 10 && rate <= 120 && range >= 72 && range <= 200)
const x = -1120, z = -2440, speed = 160
const light = { x: -.42, y: .38, z: .77 }
const axis = at => Float64Array.from({ length: 11 }, (_, i) => at + (i - 5) * 160)
const vertices = new Float32Array(121 * 4), biomes = new Float32Array(121 * 8)
for (let i = 0; i < 121; i++) {
  vertices.set([120, .71, .1, 285], 4 * i)
  biomes.set([.12, .79, .09, 0, 0, 0, 0, 0], 8 * i)
}
const heights = new Float32Array(81 ** 2).fill(120)
const cover = new Uint8Array(heights.length * grain)
for (let i = 0; i < cover.length; i += grain) cover.set([181, 26, 170, 0, 31, 201, 23], i)
const data = {
  theme: 'alpine', seed: 444, axis: axis(x), south: axis(z), at: [x, z],
  vertices, biomes, seat: { step: 16, heights, cover },
}
const { patches } = scatter(data, grid(data).climate)
assert.ok(patches.length)
function layers(kind) {
  const friends = company(data)
  return { local: nursery(data, friends, false), floor: builders[kind](data, patches, id => wooded(id, 9), friends) }
}
const field = () => new Uint8Array(maskSize * maskSize * 2)
const now = () => performance.now()
const snap = (place, metres) => Math.round(place / metres) * metres
function pose(where, angle = 6, elevation = 144) {
  const b = snap(where, 8), key = [x, b, elevation, angle].join(' ')
  return { x, b, where, angle, elevation, key, low: elevation - 120 < 52 }
}
const course = Array.from({ length: rate * 4 + 1 }, (_, i) => pose(z - 320 + i * speed / rate))
const turns = [pose(z + 320, -6), pose(z + 320, null, 184), pose(z + 320, null), pose(z - 256, 6)]
const command = course.concat(turns)
const stats = data => {
  if (!data.length) return null
  const a = data.slice().sort((a, b) => a - b)
  const sum = a.reduce((s, n) => s + n, 0)
  return { n: a.length, mean: sum / a.length, median: a[Math.ceil(.5 * a.length) - 1],
    p95: a[Math.ceil(.95 * a.length) - 1], max: a.at(-1), sum }
}
const summary = (rows, names) => Object.fromEntries(names.map(k => [k, stats(rows.map(r => r[k]))]))
const plants = g => g.reduce((n, list) => n + list.length / 8, 0)

// Rotate order. Fully compare all draw inputs and all receiver bytes,
// including shadows cast into the view by plants outside the frame.
function paired() {
  const kinds = Object.keys(builders)
  const sources = Object.fromEntries(kinds.map(k => [k, layers(k)]))
  const masks = Object.fromEntries(kinds.map(k => [k, field()]))
  const base = field()
  const rows = []
  for (const [i, p] of command.entries()) {
    if (command[i - 1]?.key === p.key) continue
    const start = now(), near = finish(sources.stock.local(x, p.b)), local = now()
    finish(contacts(base, near, x, p.b, light))
    const row = { i, pose: p, nurseryMs: local - start, contactsMs: now() - local,
      flowers: plants(near.flowers), reeds: plants(near.reeds) }
    const floors = {}
    for (let j = 0; j < kinds.length; j++) {
      const k = kinds[(j + rows.length) % kinds.length]
      masks[k].set(base)
      const a = now()
      const floor = floors[k] = finish(sources[k].floor(x, p.elevation, p.b, p.angle, p.low))
      const b = now()
      finish(floorContacts(masks[k], floor, x, p.b, light))
      row[k + 'Total'] = now() - a
      row[k + 'Floor'] = b - a
      row[k + 'Heath'] = (floor.heath.length + floor.shoots.length) / 8
    }
    row.roots = floors.stock.roots.length / 8
    for (const k of kinds.slice(1)) {
      assert.equal(Buffer.compare(masks[k], masks.stock), 0, 'contact mismatch on ' + k + ' ' + p.key)
      for (const layer of ['near', 'far', 'bracken', 'debris', 'roots'])
        assert.deepEqual(floors[k][layer], floors.stock[layer], layer + ' mismatch on ' + k + ' ' + p.key)
    }
    rows.push(row)
  }
  const moving = rows.filter(r => r.i > 2 && r.i < course.length)
  assert.ok(moving.some(r => r.shadeHeath < r.stockHeath && r.roots && (r.flowers || r.reeds)))
  return { rows, bytesComparedPerLane: rows.length * base.length, motion: summary(moving,
    ['roots', 'flowers', 'reeds', 'nurseryMs', 'contactsMs', ...kinds.flatMap(k => [k+'Floor',k+'Total',k+'Heath'])]) }
}

// Model only the cooperative scheduling up to receiver publication in
// stands.ground/plant, including the independently budgeted outer nursery.
// There is no wait for real time. Job duration in ticks is machine-specific.
function schedule(kind, coalesce = false) {
  const source = layers(kind), mask = field()
  let work, outer, horizon, lastBed, focus, key, publication, poseNow, index
  const rows = [], uploads = []
  function* grow(p, first) {
    const near = yield* source.local(x, p.b)
    yield* contacts(mask, near, x, p.b, light)
    const floor = yield* source.floor(x, p.elevation, p.b, p.angle, p.low)
    yield* floorContacts(mask, floor, x, p.b, light)
    yield
    focus = p.b
    publication = p.key
    uploads.push({ first, at: index, ticks: index - first + 1, lagM: Math.abs(focus - poseNow.where),
      stale: publication !== poseNow.key })
    yield
  }
  // Start from a settled location in both lanes.
  poseNow = course[0]
  index = 0
  finish(grow(poseNow, 0))
  key = poseNow.key
  uploads.length = 0
  lastBed = snap(poseNow.where, 16)
  horizon = finish(source.local.horizon(x, lastBed, range))
  function* extend(place) {
    horizon = yield* source.local.horizon(x, place, range)
  }
  for (index = 1; index < command.length + 240; index++) {
    poseNow = command[index] ?? command.at(-1)
    const a = now(), bed = snap(poseNow.where, 16)
    if (!outer && bed !== lastBed) {
      lastBed = bed
      outer = extend(bed)
    }
    if (outer && advance(outer, .55)) outer = undefined
    const b = now()
    const budget = Math.min(8, 1.5 + Math.abs(poseNow.where - focus) / 6)
    let remaining = budget
    do {
      if (!work && key !== poseNow.key) {
        key = poseNow.key
        work = grow(poseNow, index)
      }
      if (!work || !advance(work, remaining)) break
      work = undefined
      // When an older job finished with budget left, begin the latest key
      // immediately. Never discard work in flight or wait for a worker.
      remaining = budget - (now() - b)
    } while (coalesce && key !== poseNow.key && remaining > .15)
    const ms = now() - b
    rows.push({ index, ms, budget, overshoot: Math.max(0, ms - budget), horizonMs: b - a,
      lagM: Math.abs(poseNow.where - focus), stale: publication !== poseNow.key })
    if (index >= command.length && !work && publication === poseNow.key) break
  }
  assert.ok(horizon && !work && publication === poseNow.key)
  const drive = rows.slice(0, course.length - 1), made = uploads.filter(r => r.at < course.length)
  return { rows, uploads, motion: {
    ...summary(drive, ['ms', 'horizonMs', 'overshoot', 'lagM']), staleFrames: drive.filter(r => r.stale).length,
    ticksPerPublication: stats(made.map(r => r.ticks)), staleAtPublication: made.filter(r => r.stale).length,
    framesAfterCut: index - (command.length - 1),
  } }
}

const pair = paired()
const lanes = { stock: schedule('stock'), shade: schedule('shade'), seat: schedule('seat'),
  coalesced: schedule('seat', true) }
const result = { speed, rate, range, bytesComparedPerLane: pair.bytesComparedPerLane, contacts: pair.motion,
  schedules: Object.fromEntries(Object.entries(lanes).map(([k,v])=>[k,v.motion])) }
writeFileSync(out, JSON.stringify({ result, pair, lanes }, null, 2), { flag: 'wx' })
console.log(JSON.stringify(result))
