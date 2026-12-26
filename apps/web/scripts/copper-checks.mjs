// node --test apps/web/scripts/copper-checks.mjs
// Check the same prototypes and trajectories that the desktop adapter uses.
// No window, GPU, packaged maps or live world required.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
  load(url, context, next) {
    if (url.endsWith('/sandbox/port/layout.json')) {
      const data = JSON.parse(readFileSync(new URL(url), 'utf8'))
      return { format: 'module', shortCircuit: true, source: 'export default ' + JSON.stringify(data) }
    }
    return next(url, context)
  },
})
const { solarField, exchanges, bay } = await import('../src/sandbox/copper/exchange.ts')
const { Works } = await import('../src/sandbox/port/kit.ts')
const { planTerminal } = await import('../src/sandbox/copper/planning.ts')
const { planCopper, plates, layout, circuits, workfaces, laneDistance, apronLevel } =
  await import('../src/sandbox/copper/plan.ts')
const { loadingDocks } = await import('../src/sandbox/copper/transit.ts')
const { dutyOf, relativeTime } = await import('../src/sandbox/dispatch/duties.ts')
hooks.deregister()

const { yard, routes } = planTerminal()
const blueprints = planCopper()
const parts = [...yard.parts()]
const eps = 1e-5
function clear(plots, x, z, hx, hz) {
  for (const [a, b, w, d] of plots)
    if (Math.abs(x - a) < hx + w - eps && Math.abs(z - b) < hz + d - eps)
      assert.fail(`Overlapping footprints at ${x},${z} and ${a},${b}`)
}
test('workshop and launch envelopes agree with the headless survey and respect the real swept lanes', () => {
  const file = new URL('../src/sandbox/copper/layout.json', import.meta.url)
  assert.deepEqual(blueprints, JSON.parse(readFileSync(file, 'utf8')))
  assert.deepEqual(layout(), plates)
  for (const [i, [x, z, w, d, h]] of blueprints.entries()) {
    assert.ok(
      Math.abs(x) - w >= 80 &&
        Math.abs(x) + w <= 1655 &&
        Math.abs(z) + d <= 1555 &&
        Math.abs(x) + w + Math.abs(z) + d <= 3064,
    )
    assert.ok(w > 0 && d > 0 && h > 0 && h <= 680)
    clear(blueprints.slice(0, i), x, z, w, d)
    for (const [lane] of circuits) {
      // Rounded rectangles are convex. Extreme signed distances across a
      // parcel occur at the corners and nearest point to the lane centre.
      const dx = Math.abs(x - lane.x),
        dz = Math.abs(z - lane.z)
      const far = laneDistance(lane, lane.x + dx + w, lane.z + dz + d)
      const near = laneDistance(lane, lane.x + Math.max(0, dx - w), lane.z + Math.max(0, dz - d))
      assert.ok(far <= -4.8 || near >= 4.8, `Road at ${x},${z}`)
    }
  }
  for (const [x, z, n, m, dx, dz] of workfaces)
    clear(blueprints, x + ((n - 1) * dx) / 2, z + ((m - 1) * dz) / 2, (n * dx) / 2, (m * dz) / 2)
})

test('every industrial structure has real geometry inside its advertised clearance', (t) => {
  const used = new Set()
  let total = 0,
    placed = 0,
    detail = 0,
    triangles = 0
  const outside = []
  for (const { name, g, poses, tracks, detail: close } of parts) {
    const { pos, norm, idx } = g.g
    assert.ok(
      pos.length > 0 && pos.length % 3 === 0 && norm.length === pos.length && idx.length % 3 === 0,
      name,
    )
    assert.ok(
      pos.every(Number.isFinite) &&
        norm.every(Number.isFinite) &&
        idx.every((i) => i >= 0 && i < pos.length / 3),
      name,
    )
    placed += poses.length
    triangles += (idx.length / 3) * poses.length
    if (close) detail++
    if (tracks || (close && !/reflector|freight throat/.test(name)) || name.includes('stack')) continue
    for (const [x, y, z, turn = 0, sx = 1, sy = 1, sz = 1] of poses) {
      const block = blueprints.find(([a, b, w, d]) => Math.abs(a - x) <= w && Math.abs(b - z) <= d)
      assert.ok(block, name + ' has no envelope')
      used.add(block)
      const [a, b, w, d, h] = block
      const co = Math.cos((turn * Math.PI) / 2),
        si = Math.sin((turn * Math.PI) / 2)
      let max = 0
      for (let i = 0; i < pos.length; i += 3) {
        const u = sx * pos[i],
          v = sz * pos[i + 2],
          roof = y + sy * pos[i + 1]
        max = Math.max(
          max,
          Math.abs(x - a + co * u + si * v) - w,
          Math.abs(z - b - si * u + co * v) - d,
          roof - h,
        )
        total++
      }
      if (max > eps) outside.push([name, x, z, max])
    }
  }
  assert.deepEqual(outside.slice(0, 200), [])
  assert.equal(used.size, blueprints.length)
  assert.ok(placed > 1800 && parts.length >= 80 && detail >= 35)
  assert.ok(triangles < 3900000, 'distant geometry budget')
  t.diagnostic(
    `${placed} placements, ${parts.length} batches, ${detail} close sets, ${triangles} distance triangles, ${total} vertices checked`,
  )
})

test('haulage schedules retain their direction, separation and pavement datum on replay', () => {
  let index = 0
  const book = loadingDocks()
  assert.deepEqual(book, loadingDocks())
  for (const [lane, , count] of circuits) {
    const cars = routes.slice(index, index + count)
    const { period } = dutyOf(cars[0])
    index += count
    for (let j = 0; j <= 185; j++) {
      const t = (j * period) / 185
      const poses = cars.map((f) => f(t))
      for (const [i, [x, y, z, turn]] of poses.entries()) {
        assert.ok(Math.abs(laneDistance(lane, x, z)) < eps)
        assert.ok(y >= apronLevel && y - apronLevel <= 0.003)
        const [u, , v] = cars[i](t + 0.01)
        const step = (u - x) * Math.sin((turn * Math.PI) / 2) + (v - z) * Math.cos((turn * Math.PI) / 2)
        assert.ok(step >= -eps)
        if (step <= 0.01) {
          const { calls } = dutyOf(cars[i])
          assert.ok(
            calls.some(
              ({ centre, dwell, pose }) =>
                Math.abs(relativeTime(t, centre, period)) <= dwell / 2 + 0.46 &&
                Math.hypot(pose[0] - x, pose[2] - z) < 0.25,
            ),
          )
        }
        const [a, , b] = poses[(i + 1) % count]
        assert.ok(Math.hypot(x - a, z - b) > 14)
      }
    }
    for (const f of cars) {
      const pose = f(11.7)
      f(2371)
      assert.deepEqual(f(11.7), pose)
    }
  }
  assert.equal(index, routes.length)
})

test('parked equipment clears buildings, moving lanes and other bays', (t) => {
  const { racks, bays, waiting } = loadingDocks()
  const cells = []
  function fit(role, x, z, w, d) {
    clear(blueprints, x, z, w, d)
    clear(cells, x, z, w, d)
    for (const [lane] of circuits) {
      const dx = Math.abs(x - lane.x),
        dz = Math.abs(z - lane.z)
      const far = laneDistance(lane, lane.x + dx + w, lane.z + dz + d)
      const near = laneDistance(lane, lane.x + Math.max(0, dx - w), lane.z + Math.max(0, dz - d))
      assert.ok(far <= -4.8 || near >= 4.8, `Lane intersects parked ${role} at ${x},${z}`)
    }
    cells.push([x, z, w, d])
  }
  for (const [role, x, , z, turn] of bays) {
    const w = role === 'crew' ? 1.5 : 4
    const d = role === 'crew' || role === 'gate' ? 1.5 : 6
    fit(role, x, z, turn % 2 ? d : w, turn % 2 ? w : d)
  }
  for (const [x, , z] of waiting.flat()) fit('tractor', x, z, 2.85, 8)
  for (const [x, , z] of racks.flat()) fit('pallet', x, z, 3.44, 8.95)
  t.diagnostic(`${cells.length} reservations`)
})

test('solar drives maintain radial pitch, work reserves and bounded near geometry', (t) => {
  const beds = solarField()
  assert.deepEqual(beds, solarField())
  assert.notDeepEqual(beds, solarField(713))
  assert.equal(new Set(beds.map((b) => b.field)).size, 5)
  assert.equal(exchanges.length, 4)
  const count = new Set(beds.map((b) => b.kind)).size
  assert.ok(count >= 6)
  t.diagnostic(
    `${beds.length} drives, ${count} optical or service poses, ${exchanges.length} truck handoffs`,
  )
  for (const [
    i,
    {
      pose: [x, , z],
      field,
    },
  ] of beds.entries()) {
    const gate = exchanges.find((e) => e.field === field)?.gate
    if (gate) {
      const [across, out] = bay(gate, x, z)
      assert.ok(Math.abs(across) >= 15 + (out > -124 ? 78 : 13))
    }
    for (let j = 0; j < i; j++) {
      const [a, , b] = beds[j].pose
      assert.ok(Math.hypot(x - a, z - b) > 30)
    }
  }
  for (const { name, poses, detail } of parts) {
    if (!/reflector|freight throat/.test(name)) continue
    const model = new Works()
    detail.create(model)
    const { pos, idx } = model.g
    assert.ok(pos.every(Number.isFinite) && idx.length > 0)
    if (name.includes('freight throat')) {
      for (let i = 0; i < idx.length; i += 3) {
        const xs = idx.slice(i, i + 3).map((j) => pos[j * 3])
        const ys = idx.slice(i, i + 3).map((j) => pos[j * 3 + 1])
        const zs = idx.slice(i, i + 3).map((j) => pos[j * 3 + 2])
        assert.ok(
          Math.min(...xs) >= 16 ||
            Math.max(...xs) <= -16 ||
            Math.min(...ys) > 12 ||
            Math.max(...zs) < -23,
          name + ' encroaches on a freight road',
        )
      }
    }
    for (const [x, y, z, turn = 0, sx = 1, sy = 1, sz = 1] of poses) {
      const [a, b, w, d, h] = plates.heliostat.find(
        ([a, b, w, d]) => Math.abs(x - a) < w && Math.abs(z - b) < d,
      )
      const co = Math.cos((turn * Math.PI) / 2),
        si = Math.sin((turn * Math.PI) / 2)
      let overrun = -Infinity
      for (let j = 0; j < pos.length; j += 3) {
        const u = sx * pos[j],
          v = sz * pos[j + 2]
        overrun = Math.max(
          overrun,
          Math.abs(x - a + co * u + si * v) - w,
          Math.abs(z - b - si * u + co * v) - d,
          y + sy * pos[j + 1] - h,
        )
      }
      assert.ok(overrun < eps, `${name} outside ${a},${b} by ${overrun}`)
    }
  }
})
