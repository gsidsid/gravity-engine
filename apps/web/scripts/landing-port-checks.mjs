// node --test apps/web/scripts/landing-port-checks.mjs
// Ports, parcels, roads and trucks on the ground of contact, for every kind of
// land with a port. Heights are in metres. Limits are the worst values measured
// here, rounded up a little. Known faults are marked, see `fault` in landing.mjs.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Worker } from 'node:worker_threads'
import { seating } from '../src/sandbox/simulation/survey.ts'
import { fault, name, worlds, worst } from './landing.mjs'

/** Roads and trucks read an even grid this far out and a coarse survey beyond. */
const seated = seating.step * seating.half

const wanted = Object.entries(worlds).map(([theme, seed]) => ({ theme, seed, port: true }))
// The three ports that flights use, on land that nobody chose.
for (const theme of ['alpine', 'ice', 'badlands']) wanted.push({ theme, seed: 1234, port: true })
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
      // The land is graded 3 m below the floor, and the platform is solid.
      off.add(Math.abs(p.drawn - (p.base - 3)), at)
      if (p.inside) assert.ok(p.obstruction && p.height >= p.base + 1, at.join())
    }
  }
  t.diagnostic(`drawn ground off the grade of its parcel: ${off}`)
  assert.ok(off.value < 0.001)
})

/** Plan against contact and the steepest 14 m, over the places that `keep` picks. */
function survey(keep) {
  const height = worst(),
    grade = worst()
  for (const { world, road } of ports)
    for (const [i, p] of road.entries()) {
      if (p.water || p.obstruction || !keep(p)) continue
      const at = [name(world), Math.round(p.x), Math.round(p.z)]
      height.add(Math.abs(p.planned - p.height), at)
      const last = road[i - 1]
      if (last?.k !== p.k || last.water || last.obstruction || p.run < 7) continue
      grade.add(Math.abs(p.height - last.height) / p.run, at)
    }
  return { height, grade }
}
const near = ({ x, z }) => Math.max(Math.abs(x), Math.abs(z)) < seated - 20
test('roads near the port lie on the ground they were planned on', (t) => {
  const { height, grade } = survey(near)
  t.diagnostic(`plan off the ground: ${height}`)
  t.diagnostic(`steepest 14 m: ${grade}`)
  assert.ok(height.count > 5000 && height.value < 0.7)
  // Planned to 0.14, and loose stone adds a little.
  assert.ok(grade.value < 0.2)
})
test(
  'roads far from the port lie on the ground they were planned on',
  fault(`beyond ${seated} m roads are planned on the coarse survey, not on the drawn ground`),
  (t) => {
    const { height, grade } = survey((p) => !near(p))
    t.diagnostic(`plan off the ground: ${height}`)
    t.diagnostic(`steepest 14 m: ${grade}`)
    assert.ok(height.count > 1000)
    assert.ok(height.value < 0.7 && grade.value < 0.2, `${height} / ${grade}`)
  },
)
test('no road runs under water', fault('the road planner does not know the level of the sea'), (t) => {
  const wet = ports.flatMap(({ world, road }) => {
    const under = road.filter((p) => p.water).length
    return under ? [`${name(world)}: ${((100 * under) / road.length).toFixed(0)}%`] : []
  })
  t.diagnostic(`under water: ${wet.join(', ')}`)
  assert.deepEqual(wet, [])
})
/** Truck wheels against contact, over the places that `keep` picks. */
function wheels(keep) {
  const off = worst()
  for (const { world, trucks } of ports)
    for (const p of trucks)
      if (!p.obstruction && !p.water && keep(p))
        off.add(Math.abs(p.wheels - p.height), [name(world), Math.round(p.x), Math.round(p.z)])
  return off
}
test('trucks near the port drive on the ground', (t) => {
  const off = wheels(near)
  t.diagnostic(`wheels off the ground: ${off}`)
  assert.ok(off.count > 1000 && off.value < 1)
})
test(
  'trucks far from the port drive on the ground',
  fault(`beyond ${seated} m trucks follow roads that are planned on the coarse survey`),
  (t) => {
    const off = wheels((p) => !near(p))
    t.diagnostic(`wheels off the ground: ${off}`)
    assert.ok(off.count > 100)
    assert.ok(off.value < 1, `${off}`)
  },
)
/** Metres of road in version 0.1.0 at the ports that flights use. */
const before = { 'alpine 7': 26_700, 'ice 50': 24_600, 'badlands 39': 16_100 }
test(
  'the ports that flights use keep at least half of their roads, and some trucks',
  fault('the new land is too steep for the planner around Range 04 and the Frost terminal'),
  (t) => {
    const cut = []
    for (const { world, metres, lanes, count } of ports) {
      const line = `${name(world)}: ${(metres / 1000).toFixed(1)} km of road, ${lanes} truck lanes, ${count} parcels`
      t.diagnostic(line)
      if (metres < (before[name(world)] ?? 0) / 2 || !lanes) cut.push(line)
    }
    assert.deepEqual(cut, [])
  },
)
