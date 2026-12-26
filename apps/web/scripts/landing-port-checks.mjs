// node --test apps/web/scripts/landing-port-checks.mjs
// Ports, parcels, roads and trucks on the ground of contact, for every kind of
// land with a port. Heights are in metres. Limits are the worst values measured
// here, rounded up a little.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Worker } from 'node:worker_threads'
import { road_plan } from '../src/pkg/gravity.js'
import { entrances } from '../src/sandbox/districts/entrances.ts'
import { seating } from '../src/sandbox/simulation/survey.ts'
import { name, worlds, worst } from './landing.mjs'

/** The renderer has an even grid of the ground this far out, and a coarse
 * survey beyond. */
const seated = seating.step * seating.half

const wanted = Object.entries(worlds).map(([theme, seed]) => ({ theme, seed, port: true }))
// The three ports that flights use, on land that nobody chose.
for (const theme of ['alpine', 'ice', 'badlands']) wanted.push({ theme, seed: 1234, port: true })
// Trucks go far out at few ports, and this is one of them.
wanted.push({ theme: 'ice', seed: 7, port: true })
const measure = (world) =>
  new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./landing-port.mjs', import.meta.url), { workerData: world })
    worker.once('message', resolve)
    worker.once('error', reject)
    worker.once('exit', (code) => reject(Error(`${name(world)} ended early with ${code}`)))
  })
const ports = []
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (wanted.length) ports.push(await measure(wanted.shift()))
  }),
)
ports.sort((a, b) => name(a.world).localeCompare(name(b.world)))

test('every apron is level, holds a ship and is drawn where it holds it', (t) => {
  const flat = worst(),
    drawn = worst()
  for (const { world, base, landed, apron } of ports) {
    assert.ok(landed.landed && landed.on_pad, name(world))
    for (const p of apron) {
      const at = [name(world), p.x, p.z]
      drawn.add(Math.abs(p.drawn - base), at)
      assert.equal(p.obstruction, p.built, at.join())
      if (!p.built) flat.add(Math.abs(p.height - base), at)
    }
  }
  t.diagnostic(`contact off the level: ${flat}`)
  t.diagnostic(`drawn off the level: ${drawn}`)
  assert.ok(flat.count > 40 * ports.length)
  assert.ok(flat.value < 0.001 && drawn.value < 0.001)
})

test('no ground stands through the platform of a parcel and none sinks away from it', (t) => {
  const off = worst()
  for (const { world, count, parcels } of ports) {
    assert.ok(count > 30, name(world))
    for (const p of parcels) {
      const at = [name(world), p.x, p.z]
      // The land is graded 3 m below the floor. A platform is solid, and open
      // ground lies bare between its buildings.
      off.add(Math.abs(p.drawn - (p.base - 3)), at)
      if (p.open) assert.ok(p.obstruction || Math.abs(p.height - (p.base - 3)) < 0.001, at.join())
      else if (p.inside) assert.ok(p.obstruction && p.height >= p.base + 1, at.join())
    }
  }
  t.diagnostic(`drawn ground off the grade of its parcel: ${off}`)
  assert.ok(off.value < 0.001)
})

/** Plan against contact and the steepest 14 m, over the places that `keep` picks. */
function survey(keep) {
  const height = worst(),
    grade = worst()
  const tight = worst()
  let steep = 0
  for (const { world, road } of ports)
    for (const [i, p] of road.entries()) {
      if (p.water || p.obstruction || !keep(p)) continue
      const at = [name(world), Math.round(p.x), Math.round(p.z)]
      // The mesh of the ground has cells of 8 m. It cannot hold the bank
      // between two roads on a slope that nearly touch.
      const beside = (o) =>
        o.k !== p.k && Math.hypot(o.x - p.x, o.z - p.z) < 30 && Math.abs(o.planned - p.planned) > 5
      if (Math.abs(p.planned - p.height) > 0.7 && road.some(beside)) {
        tight.add(Math.abs(p.planned - p.height), at)
        continue
      }
      height.add(Math.abs(p.planned - p.height), at)
      const last = road[i - 1]
      if (last?.k !== p.k || last.water || last.obstruction || p.run < 7) continue
      const climb = Math.abs(p.height - last.height) / p.run
      grade.add(climb, at)
      if (climb > 0.2) steep++
    }
  return { height, grade, steep, tight }
}
/** Where the renderer keeps a finer grid of the ground. Roads must not depend
 * on it. */
const near = ({ x, z }) => Math.max(Math.abs(x), Math.abs(z)) < seated - 20
for (const [where, keep, count, grades] of [
  ['near the port', near, 5000, 0.2],
  // Two parcels can be too close together for the height between them. The road
  // from one to the other is then as steep as it must be, and trucks avoid it.
  ['far from the port', (p) => !near(p), 5000, 0.28],
])
  test(`roads ${where} lie on the ground that was built for them`, (t) => {
    const { height, grade, steep, tight } = survey(keep)
    t.diagnostic(`deck off the ground: ${height}`)
    t.diagnostic(`beside a road at another height: ${tight}`)
    assert.ok(tight.count <= 1 && !(tight.value > 1.2), `${tight}`)
    t.diagnostic(`steepest 14 m: ${grade}, ${steep} steeper than 0.2`)
    assert.ok(height.count > count && height.value < 0.7, `${height}`)
    // Built to 0.13. Where a road meets level ground its last metres differ.
    assert.ok(grade.value < grades, `${grade}`)
    assert.ok(steep < 0.0005 * grade.count, `${steep} of ${grade.count} are steeper than 0.2`)
  })
test('no road runs under water', (t) => {
  const wet = ports.flatMap(({ world, road }) => {
    const under = road.filter((p) => p.water).length
    return under ? [`${name(world)}: ${((100 * under) / road.length).toFixed(0)}%`] : []
  })
  assert.deepEqual(wet, [])
})
for (const [where, keep, count] of [
  ['near the port', near, 5000],
  ['far from the port', (p) => !near(p), 100],
])
  test(`trucks ${where} drive on the ground`, (t) => {
    const off = worst()
    for (const { world, trucks } of ports)
      for (const p of trucks)
        if (!p.obstruction && !p.water && keep(p))
          off.add(Math.abs(p.wheels - p.height), [name(world), Math.round(p.x), Math.round(p.z)])
    t.diagnostic(`wheels off the ground: ${off}`)
    assert.ok(off.count > count && off.value < 0.6, `${off}`)
  })
/** Metres of road in version 0.1.0 at the ports that flights use. */
const before = { 'alpine 7': 26_700, 'ice 50': 24_600, 'badlands 39': 16_100 }
test('every port has trucks, and the ports that flights use have the roads they had', (t) => {
  const cut = []
  for (const { world, metres, lanes, count } of ports) {
    const line = `${name(world)}: ${(metres / 1000).toFixed(1)} km of road, ${lanes} truck lanes, ${count} parcels`
    t.diagnostic(line)
    if (metres < (before[name(world)] ?? 0) || !lanes) cut.push(line)
  }
  assert.deepEqual(cut, [])
})
test('the planner and the renderer agree on where the gates are', () => {
  // With a parcel beyond every gate on level land, a road ends at each.
  const axis = Float64Array.of(-10_000, 10_000)
  for (const theme of ['alpine', 'ice', 'badlands']) {
    const gates = entrances(theme)
    const parcels = gates.map(([x, z, u, v]) => [x + 910 * u, z + 910 * v, 80, 80])
    const roads = JSON.parse(
      road_plan(JSON.stringify({ theme, parcels }), axis, new Float32Array(4).fill(180)),
    )
    const ends = new Set(roads.map(({ b }) => b.join()))
    for (const [x, z] of gates) assert.ok(ends.has([x, z].join()), `${theme} ${x} ${z}`)
  }
})
