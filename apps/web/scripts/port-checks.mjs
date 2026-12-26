// node --test apps/web/scripts/port-checks.mjs
// Check the same prototypes and trajectories that the desktop adapter uses.
// No window, GPU, packaged maps or live world required.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { withRoads } from './roads.mjs'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'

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
const { dutyOf, relativeTime } = await import('../src/sandbox/dispatch/duties.ts')
const { expressConvoy } = await import('../src/sandbox/port/arcticSchedule.ts')
const { serviceCircuits, streetOccupied, timetable } = await import('../src/sandbox/port/traffic.ts')
const { planPort } = await import('../src/sandbox/port/planning.ts')
const { skiff } = await import('../src/sandbox/port/arcticSkiff.ts')
const { gates: iceGates } = await import('../src/sandbox/port/arcticMouth.ts')
const { planArctic } = await import('../src/sandbox/port/arcticPlanning.ts')
const { frost, arcticBounds } = await import('../src/sandbox/port/arcticPlan.ts')
const { furnish } = await import('../src/sandbox/port/groundOps.ts')
const { Yard } = await import('../src/sandbox/port/fabrication.ts')
const { raiseAtOnce } = await import('../src/sandbox/port/raise.ts')
const { assignVehicle } = await import('../src/sandbox/port/traffic.ts')
const { writeDrive } = await import('../src/sandbox/motorpool/traction.ts')
const { Works } = await import('../src/sandbox/port/kit.ts')
const { landingSurface } = await import('../src/sandbox/port/paving.ts')
const { footprints, runwayHalfSize, pavementBounds } = await import('../src/sandbox/port/layout.ts')
const { exchanges, exchange } = await import('../src/sandbox/copper/exchange.ts')
const { transit } = await import('../src/sandbox/copper/transit.ts')
const { entrances, rangeWalls, loadingOffset } = await import('../src/sandbox/districts/entrances.ts')
const { routes: roads } = await import('../src/sandbox/districts/routes.ts')
const { portSite } = await import('../src/sandbox/land/field.ts')
const { dispatch } = await import('../src/sandbox/districts/serviceRoad.ts')
const { laneDistance } = await import('../src/sandbox/copper/plan.ts')
const { circuits } = await import('../src/sandbox/copper/transit.ts')
const { registerRoadbed, roadbed } = await import('../src/sandbox/districts/roadbed.ts')
const { routeMapName } = await import('../src/sandbox/districts/streets.ts')
const { regionalTimetable } = await import('../src/sandbox/port/feeder.ts')
const { lineHaul } = await import('../src/sandbox/port/linehaul.ts')
const { initSync, landscape, site_plan } = await import('../src/pkg/gravity.js')
const { unpack } = await import('../src/sandbox/simulation/survey.ts')
const { decodeSite } = await import('../src/sandbox/simulation/sites.ts')
const { worldFor } = await import('../src/sandbox/simulation/worlds.ts')
hooks.deregister()

const [clear] = runwayHalfSize
const { works, yard, routes } = planPort()
const zones = new Map()
const key = (x, z) => Math.floor(x / 96) * 100 + Math.floor(z / 96)
for (const f of footprints) {
  const [x, z, u, v] = f
  for (let i = Math.floor((x - u - 0.01) / 96); i <= Math.floor((x + u + 0.01) / 96); i++)
    for (let j = Math.floor((z - v - 0.01) / 96); j <= Math.floor((z + v + 0.01) / 96); j++) {
      const k = i * 100 + j
      if (!zones.has(k)) zones.set(k, [])
      zones.get(k).push(f)
    }
}

const { north, south, west, east, core } = pavementBounds
const districts = landingSurface()
const tiles = districts.map(({ world }) => world)
const { abs } = Math
function tessellate(rectangles, [x1, y1, x2, y2]) {
  const eps = 0.000001
  const t = rectangles.map(([x, y, w, h]) => [x, y, x + w, y + h])
  let area = 0
  for (let i = 0; i < t.length; i++) {
    const [x, y, u, v] = t[i]
    assert.ok(x >= x1 - eps && y >= y1 - eps && u <= x2 + eps && v <= y2 + eps && x < u && y < v)
    for (let j = 0; j < i; j++) {
      const [a, b, c, d] = t[j]
      assert.ok(
        c <= x + eps || a >= u - eps || d <= y + eps || b >= v - eps,
        'Overlapping tile pair ' + i + ' ' + j,
      )
    }
    area += (u - x) * (v - y)
  }
  assert.ok(
    abs(area - (x2 - x1) * (y2 - y1)) < eps,
    'Missing ' + ((x2 - x1) * (y2 - y1) - area) + ' sq m',
  )
  return area
}

test('runway, pad, aprons and the paved connection between the banks have no seams or overlaps', (t) => {
  const outer = []
  for (const { name, poses, g } of yard.parts()) {
    if (name !== 'Lower apron') continue
    // Read the bearing plate below its drainage trim from the actual mesh.
    const { pos } = g.g,
      bed = []
    const bottom = Math.min(...pos.filter((_, i) => i % 3 === 1))
    for (let i = 0; i < pos.length; i += 3) if (pos[i + 1] === bottom) bed.push([pos[i], pos[i + 2]])
    const xs = bed.map((p) => p[0]),
      zs = bed.map((p) => p[1])
    const x0 = Math.min(...xs),
      x1 = Math.max(...xs),
      z0 = Math.min(...zs),
      z1 = Math.max(...zs)
    for (const x of [x0, x1])
      for (const z of [z0, z1]) assert.ok(bed.some(([u, v]) => u === x && v === z))
    for (const [x, y, z, turn, sx, sy, sz] of poses) {
      assert.ok(y === 0 && turn === 0 && sy === 1)
      outer.push([x + x0 * sx, z + z0 * sz, (x1 - x0) * sx, (z1 - z0) * sz])
    }
    break
  }
  const coreArea = tessellate(tiles, [-core, north, core, south])
  const siteArea = tessellate(tiles.concat(outer), [west, north, east, south])
  t.diagnostic(JSON.stringify({ coreArea, siteArea, tiles: tiles.length, outer: outer.length }))
})

test('all local east/south metre cells in the 160 × 1620 clear zone are on a single paved finish', (t) => {
  let count = 0
  const [rx, rz] = runwayHalfSize
  for (let z = -rz + 0.5; z < rz; z++)
    for (let x = -rx + 0.5; x < rx; x++) {
      let surface
      for (const {
        zone,
        world: [a, b, w, h],
      } of districts)
        if (a <= x && x < a + w && b <= z && z < b + h) {
          assert.equal(surface, undefined)
          surface = zone
        }
      assert.ok(surface)
      if (abs(x) < 74 && abs(z) < 798) assert.equal(surface, abs(z) < 74 ? 'pad' : 'runway')
      count++
    }
  t.diagnostic(count + ' × 1 m² runway cells')
})

test('all collision envelopes fit the prepared grade with a 25 m margin and clear the runway', () => {
  for (const f of footprints) {
    assert.equal(f.length, 5)
    assert.ok(f.every(Number.isFinite))
    const [x, z, u, v, h] = f
    assert.ok(u > 0 && v > 0 && h > 0)
    assert.ok(x - u >= -1315 && x + u <= 1675 && z - v >= -1165 && z + v <= 1205)
    assert.ok(Math.abs(x) - u > clear)
  }
})

function inVolume(x, y, z) {
  if (y < 0.24) return true // inlaid street markings, gratings and road bed
  for (const f of zones.get(key(x, z)) ?? []) {
    if (Math.abs(x - f[0]) <= f[2] + 0.001 && Math.abs(z - f[1]) <= f[3] + 0.001 && y <= f[4] + 0.001)
      return true
  }
  return false
}

function inspect(name, geometry, [a, h, b, turn = 0, sx = 1, sy = 1, sz = 1]) {
  const angle = (turn * Math.PI) / 2,
    c = Math.cos(angle),
    s = Math.sin(angle)
  const { pos, idx } = geometry
  let lo = Infinity,
    hi = -Infinity
  for (let i = 0; i < pos.length; i += 3) {
    const x = a + pos[i] * sx * c + pos[i + 2] * sz * s
    const y = h + pos[i + 1] * sy
    const z = b - pos[i] * sx * s + pos[i + 2] * sz * c
    lo = Math.min(lo, x)
    hi = Math.max(hi, x)
    if (
      !Number.isFinite(x + y + z) ||
      Math.abs(x) <= clear ||
      x > 1675 ||
      x < -1315 ||
      z > 1205 ||
      z < -1165 ||
      !inVolume(x, y, z)
    )
      assert.fail(name + ' outside permitted volume at ' + JSON.stringify([x, y, z]))
  }
  // A single combined campus mesh straddles both sides of the flight line.
  // Its triangle edges must still stay strictly on one side.
  if (lo < 0 && hi > 0) {
    const east = (i) => a + pos[3 * idx[i]] * sx * c + pos[3 * idx[i] + 2] * sz * s
    for (let i = 0; i < idx.length; i += 3) {
      if (east(i) * east(i + 1) < 0 || east(i) * east(i + 2) < 0) assert.fail(name + ' crosses runway')
    }
  }
}

// A tilted row of tools may overlap in world-aligned boxes without
// touching. Use the separating axes of the two actual oriented bays.
function occupiedBays(name, pos, poses, boxes) {
  if (!/^(frost|range) • [a-z]+ bay /.test(name)) return
  let x0 = Infinity,
    x1 = -Infinity,
    z0 = Infinity,
    z1 = -Infinity
  for (let i = 0; i < pos.length; i += 3) {
    x0 = Math.min(x0, pos[i])
    x1 = Math.max(x1, pos[i])
    z0 = Math.min(z0, pos[i + 2])
    z1 = Math.max(z1, pos[i + 2])
  }
  for (const [x, y, z, turn = 0] of poses) {
    const c = Math.cos(turn * Math.PI * 0.5),
      s = Math.sin(turn * Math.PI * 0.5)
    const axes = [
      [c, -s],
      [s, c],
    ]
    const a = x + 0.5 * (c * (x0 + x1) + s * (z0 + z1))
    const b = z + 0.5 * (c * (z0 + z1) - s * (x0 + x1))
    const project = ([u, v]) =>
      0.5 * ((x1 - x0) * Math.abs(c * u - s * v) + (z1 - z0) * Math.abs(s * u + c * v))
    const label = name + ' ' + [x.toFixed(2), y.toFixed(2), z.toFixed(2)].join()
    for (const other of boxes) {
      if (Math.abs(y - other.y) > 0.31 || Math.abs(a - other.a) > 15 || Math.abs(b - other.b) > 15)
        continue
      const separated = [...axes, ...other.axes].some(
        (axis) =>
          Math.abs(axis[0] * (a - other.a) + axis[1] * (b - other.b)) >=
          project(axis) + other.project(axis) - 0.03,
      )
      assert.ok(separated, label + ' overlaps ' + other.label)
    }
    boxes.push({ label, a, b, y, axes, project })
  }
}

function inspectDetail(name, detail, poses, low, inspect, boxes) {
  const full = new Works()
  detail.create(full)
  const { pos, norm, idx } = full.g
  assert.equal(pos.length, norm.length, name)
  assert.ok(pos.every(Number.isFinite) && norm.every(Number.isFinite), name)
  assert.ok(idx.length % 3 === 0 && idx.length > low.idx.length, name)
  assert.ok(
    idx.every((i) => Number.isInteger(i) && i >= 0 && i < pos.length / 3),
    name,
  )
  assert.ok(Number.isFinite(detail.radius) && detail.radius > 0, name)
  // A prototype can straddle unequal height limits at a second pose.
  // Test every installation, including the two different launch scales.
  for (const pose of poses) inspect(name + ' close', full.g, pose)
  occupiedBays(name, pos, poses, boxes)
  return idx.length / 3
}

test('all placed opaque geometry stays inside the advertised site and obstacle heights', (ctx) => {
  const counts = {
    batches: 0,
    instances: 0,
    moving: 0,
    lights: 0,
    vertices: 0,
    triangles: 0,
    detailGroups: 0,
    closeModelTriangles: 0,
  }
  const boxes = []
  function check({ name, g, poses, tracks, detail }) {
    const geom = g.g
    const n = geom.pos.length / 3
    assert.equal(geom.norm.length, geom.pos.length)
    assert.equal(geom.idx.length % 3, 0)
    assert.ok(
      geom.idx.every((i) => Number.isInteger(i) && i >= 0 && i < n),
      name,
    )
    assert.ok(geom.norm.every(Number.isFinite), name)
    assert.ok(g.lamps.every((l) => l.at.every(Number.isFinite) && l.size > 0))
    for (const pose of poses) inspect(name, geom, pose)
    counts.batches++
    counts.instances += poses.length
    counts.moving += tracks?.length ?? 0
    counts.vertices += n * poses.length
    counts.lights += g.lamps.length * poses.length
    counts.triangles += (geom.idx.length / 3) * poses.length
    if (detail) {
      counts.detailGroups++
      counts.closeModelTriangles += inspectDetail(name, detail, poses, geom, inspect, boxes)
    }
    if (tracks) {
      assert.equal(tracks.length, poses.length)
      for (const [id, path] of tracks.entries()) {
        assert.deepEqual(path(0), poses[id])
        for (const time of [1.26, 11.13, 23.2, 59.13, 82.3, 165.1, 2275.11])
          inspect(name, geom, path(time))
        assert.deepEqual(path(0), poses[id], name + ' failed replay seek')
      }
    }
  }
  check({ name: 'Apron', g: works, poses: [[0, 0, 0]] })
  for (const part of yard.parts()) check(part)
  assert.ok(boxes.length > 30)
  ctx.diagnostic(boxes.length + ' non-overlapping service placements')
  assert.ok(counts.instances > 0 && counts.moving > 0 && counts.lights > 0)
  ctx.diagnostic(JSON.stringify(counts))
})

test('the apron fleet follows continuous paths and returns to its original pose after a replay seek', () => {
  assert.ok(routes.length > 0)
  for (const track of routes) {
    const initial = track(0)
    let last = initial
    for (let i = 1; i <= 720; i++) {
      const current = track(0.5 * i)
      const [x, y, z] = current
      assert.ok(Number.isFinite(x + y + z))
      assert.ok(inVolume(x, y + 3.4, z))
      const step = Math.hypot(last[0] - x, last[2] - z)
      assert.ok(step < 10, 'discontinuous movement across a corner')
      if (step <= 0.1) {
        const { period, calls } = dutyOf(track)
        assert.ok(
          calls.some(
            ({ centre, dwell, pose }) =>
              Math.abs(relativeTime(0.5 * i - 0.25, centre, period)) < dwell / 2 + 0.15 &&
              Math.hypot(pose[0] - x, pose[2] - z) < 0.11,
          ),
        )
      }
      assert.ok(Math.abs(x) > clear)
      last = current
    }
    assert.deepEqual(track(0), initial)
  }
})

test('service vehicles brake for the hairpins and maintain clearance through each circuit', (ctx) => {
  const positions = routes.map((f) => f(0))
  const velocities = routes.map(() => [0, 0])
  let min2 = Infinity,
    peak = 0
  const dt = 0.5
  for (let t = dt; t <= 390; t += dt) {
    for (let i = 0; i < routes.length; i++) {
      const p = routes[i](t),
        q = positions[i],
        v = velocities[i]
      const a = (p[0] - q[0]) / dt,
        b = (p[2] - q[2]) / dt
      if (t > dt) peak = Math.max(peak, Math.hypot(a - v[0], b - v[1]) / dt)
      const heading = (p[3] * Math.PI) / 2
      const step = a * Math.sin(heading) + b * Math.cos(heading)
      assert.ok(step >= -1e-8)
      if (step <= 0) {
        const { period, calls } = dutyOf(routes[i])
        assert.ok(
          calls.some(
            ({ centre, dwell }) => Math.abs(relativeTime(t - dt / 2, centre, period)) <= dwell / 2,
          ),
        )
      }
      v[0] = a
      v[1] = b
      for (let j = 0; j < i; j++) {
        const other = positions[j]
        const dx = p[0] - other[0]
        if (Math.abs(dx) > 12) continue
        min2 = Math.min(min2, dx * dx + (p[2] - other[2]) ** 2)
      }
      positions[i] = p
    }
  }
  ctx.diagnostic(
    routes.length +
      ' vehicles, max ' +
      peak.toFixed(3) +
      ' m/s², minimum centre separation ' +
      Math.sqrt(min2).toFixed(3) +
      ' m',
  )
  assert.ok(peak < 2.4)
  assert.ok(min2 >= 9.99 ** 2)
})

test('Frost has a matching headless obstacle snapshot and an independent 3.1 km flight line', () => {
  const saved = JSON.parse(
    readFileSync(new URL('../src/sandbox/port/layout-ice.json', import.meta.url), 'utf8'),
  )
  assert.deepEqual(saved, arcticBounds)
  assert.notDeepEqual(saved, footprints)
  const [hw, hd] = frost.clear
  for (const envelope of saved) {
    assert.equal(envelope.length, 5)
    assert.ok(envelope.every(Number.isFinite))
    const [x, z, u, v, h] = envelope
    assert.ok(u > 0 && v > 0 && h > 0)
    assert.ok(Math.abs(x) + u <= frost.pavement[0] && Math.abs(z) + v <= frost.pavement[1])
    assert.ok(Math.abs(x) - u > hw || Math.abs(z) - v > hd)
  }
})

test('Frost structures and moving machinery remain inside the authority envelopes, including after seeks', (ctx) => {
  const { works, yard, outlets } = planArctic()
  const lookup = new Map()
  for (const f of arcticBounds) {
    const [x, z, u, v] = f
    for (let i = Math.floor((x - u - 0.001) / 96); i <= Math.floor((x + u + 0.001) / 96); i++)
      for (let j = Math.floor((z - v - 0.001) / 96); j <= Math.floor((z + v + 0.001) / 96); j++) {
        const k = i * 100 + j
        if (!lookup.has(k)) lookup.set(k, [])
        lookup.get(k).push(f)
      }
  }
  let instances = 0,
    triangles = 0,
    vertices = 0,
    lights = 0,
    moving = 0,
    detailGroups = 0,
    closeModelTriangles = 0
  function inspectFrost(name, mesh, [x, y, z, turn = 0, sx = 1, sy = 1, sz = 1]) {
    const a = (turn * Math.PI) / 2,
      c = Math.cos(a),
      s = Math.sin(a)
    const { pos } = mesh
    for (let i = 0; i < pos.length; i += 3) {
      const u = x + c * pos[i] * sx + s * pos[i + 2] * sz,
        v = z - s * pos[i] * sx + c * pos[i + 2] * sz,
        h = y + pos[i + 1] * sy
      if (h < 0.24) continue
      const list = lookup.get(key(u, v)) ?? []
      if (
        !list.some(
          ([x, z, du, dv, height]) =>
            Math.abs(x - u) <= du + 0.002 && Math.abs(z - v) <= dv + 0.002 && h <= height + 0.002,
        )
      ) {
        assert.fail(name + ' outside obstacle at ' + JSON.stringify([u, h, v]))
      }
      if (Math.abs(u) <= frost.clear[0] && Math.abs(v) <= frost.clear[1])
        assert.fail(name + ' obstructs runway')
    }
  }
  const boxes = []
  function check({ name, g, poses, tracks, detail }) {
    const { pos, idx, norm } = g.g
    assert.equal(norm.length, pos.length)
    assert.ok(pos.every(Number.isFinite) && norm.every(Number.isFinite))
    assert.ok(
      idx.length % 3 === 0 && idx.every((i) => Number.isInteger(i) && i >= 0 && i < pos.length / 3),
    )
    assert.ok(g.lamps.every((l) => l.at.every(Number.isFinite) && l.size > 0))
    triangles += (poses.length * idx.length) / 3
    vertices += (poses.length * pos.length) / 3
    lights += poses.length * g.lamps.length
    instances += poses.length
    for (const p of poses) inspectFrost(name, g.g, p)
    if (tracks) {
      moving += tracks.length
      for (const [i, path] of tracks.entries()) {
        for (const t of [12.73, 116.99, 713.16]) inspectFrost(name, g.g, path(t))
        assert.deepEqual(path(0), poses[i])
      }
    }
    if (detail) {
      closeModelTriangles += inspectDetail(name, detail, poses, g.g, inspectFrost, boxes)
      detailGroups++
    }
  }
  check({ name: 'threshold lights', g: works, poses: [[0, 0, 0]] })
  for (const part of yard.parts()) check(part)
  assert.ok(boxes.length > 30)
  ctx.diagnostic(boxes.length + ' non-overlapping service placements')
  assert.ok(moving > 0 && detailGroups > 0)
  assert.ok(
    outlets.length && outlets.every(([x, y, z, size]) => Number.isFinite(x + y + z) && size > 0),
  )
  ctx.diagnostic(
    JSON.stringify({
      instances,
      triangles,
      vertices,
      lights,
      moving,
      detailGroups,
      closeModelTriangles,
    }),
  )
})

test('the polar service convoy stays on its cleared lanes through a full circuit', (ctx) => {
  const { routes } = planArctic(),
    initial = routes.map((path) => path(0))
  const prior = initial.slice()
  let minimum = Infinity
  // Preserve the ordering within each independent loop and check the
  // convoy ahead, including the wrap between the last and first members.
  const count = routes.length / 2
  assert.ok(count > 0 && Number.isInteger(count))
  const clocks = [expressConvoy(-1), expressConvoy(1)]
  const lengths = clocks.map((c) => c.period)
  const speeds = prior.map(() => [0, 0]),
    stops = new Set()
  let peak = 0,
    vmax = 0
  const dt = 0.25
  for (let t = dt; t <= Math.max(...lengths) + 1; t += dt) {
    const p = routes.map((at) => at(t))
    for (let j = 0; j < p.length; j++) {
      const [x, , z, angle = 0] = p[j]
      assert.ok(Math.abs(x) > 90 && Math.abs(x) < 143 && Math.abs(z) <= 1480.001)
      const [u, , v] = p[j % count === count - 1 ? j + 1 - count : j + 1]
      minimum = Math.min(minimum, Math.hypot(u - x, v - z))
      const step =
        (x - prior[j][0]) * Math.sin(angle * Math.PI * 0.5) +
        (z - prior[j][2]) * Math.cos(angle * Math.PI * 0.5)
      const vx = (x - prior[j][0]) / dt,
        vz = (z - prior[j][2]) / dt
      const speed = Math.hypot(vx, vz)
      assert.ok(step >= -1e-8 && step <= 8.92 * dt)
      vmax = Math.max(vmax, speed)
      if (t > dt) peak = Math.max(peak, Math.hypot(vx - speeds[j][0], vz - speeds[j][1]) / dt)
      speeds[j] = [vx, vz]
      // Full stops are only permitted at an active road scanner.
      if (speed < 1e-8) {
        const clock = clocks[Math.floor(j / count)]
        const call = clock.inspection.find((b) => Math.abs(b.z - z) < 1e-6)
        assert.ok(call && Math.abs(call.delta(t - dt * 0.5)) <= call.dwell * 0.5 + 1e-7)
        assert.ok(Math.abs(x - call.side * 136) < 1e-6)
        stops.add(j + ',' + Math.round(z))
      }
      prior[j] = p[j]
    }
  }
  assert.ok(peak < 2.4, 'acceleration ' + peak)
  assert.ok(vmax > 8.75)
  assert.equal(stops.size, routes.length * 3)
  ctx.diagnostic(
    stops.size +
      ' planned stop pairs, peak ' +
      peak.toFixed(3) +
      ' m/s², speed ' +
      vmax.toFixed(2) +
      ' m/s',
  )
  assert.ok(minimum >= 17)
  assert.deepEqual(
    routes.map((at) => at(0)),
    initial,
  )
  ctx.diagnostic(routes.length + ' vehicles, minimum following distance ' + minimum.toFixed(2) + ' m')
})

test('each ground service prototype and its close-up version fit the same working bay', (ctx) => {
  let variants = 0,
    farTriangles = 0,
    closeTriangles = 0
  for (const site of ['frost', 'copper', 'range'])
    for (const stock of ['crew', 'pump', 'lift', 'cargo', 'work', 'gate']) {
      const [w, d, h] = stock === 'crew' ? [3, 3, 2] : stock === 'gate' ? [8, 3, 5] : [8, 12, 5]
      const shapes = new Set()
      for (let k = 0; k < (stock === 'crew' ? 3 : 4); k++) {
        const tri = []
        for (const detail of [false, true]) {
          const g = new Works()
          furnish(g, site, stock, k, detail)
          const { pos, idx, norm } = g.g
          assert.ok(pos.length && idx.length && idx.length % 3 === 0)
          assert.ok(pos.every(Number.isFinite) && norm.every(Number.isFinite))
          for (let i = 0; i < pos.length; i += 3) {
            if (
              Math.abs(pos[i]) > 0.5 * w ||
              Math.abs(pos[i + 2]) > 0.5 * d ||
              pos[i + 1] > h ||
              pos[i + 1] < -0.01
            )
              assert.fail(
                [site, stock, k, detail, 'geometry outside bay', ...pos.slice(i, i + 3)].join(' '),
              )
          }
          if (!detail) shapes.add(JSON.stringify(pos))
          tri.push(idx.length / 3)
        }
        assert.ok(tri[1] > tri[0], stock)
        variants++
        farTriangles += tri[0]
        closeTriangles += tri[1]
      }
      assert.ok(shapes.size >= 2, stock + ' has no geometry variation')
    }
  ctx.diagnostic(JSON.stringify({ variants, farTriangles, closeTriangles }))
})

test('the collector lanes clear the final loaded pallet rows, including the west quay carrier', (ctx) => {
  const roads = serviceCircuits()
  let stacks = 0
  const camera = routes[19](65)
  for (const { name, g, poses } of yard.parts()) {
    if (name === 'Transfer quays') {
      const eastEdges = roads.filter((r) => r.y < 1).map((r) => abs(r.x) + r.width + 4.41)
      const reserve = Math.max(...eastEdges)
      assert.ok(reserve > 100)
      for (const [x, , z, , scale] of poses) {
        const pos = g.g.pos
        for (let i = 0; i < pos.length; i += 3) {
          assert.ok(abs(x + scale * pos[i]) > reserve, 'quay toe obstructs service lane at ' + [x, z])
        }
      }
    }
    if (name !== 'Quay • mobile pallet stacks') continue
    const { pos } = g.g
    let width = 0,
      length = 0,
      height = 0
    for (let i = 0; i < pos.length; i += 3) {
      // Ignore the flush grating on the walk beside the boxes.
      if (pos[i + 1] < 0.1) continue
      width = Math.max(width, abs(pos[i]))
      length = Math.max(length, abs(pos[i + 2]))
      height = Math.max(height, pos[i + 1])
    }
    for (const [x, y, z, yaw = 0, sx = 1, sy = 1, sz = 1] of poses) {
      assert.equal(yaw, 0)
      assert.equal(
        streetOccupied(roads, x, y, z, width * sx, length * sz, height * sy),
        false,
        'freight obstruction ' + [x, y, z],
      )
      const [a, h, b] = camera
      assert.ok(
        h + 1.61 < y ||
          h + 1.61 > y + height * sy ||
          abs(a - x) > width * sx + 1.95 ||
          abs(b - z) > length * sz + 1.95,
      )
      stacks++
    }
    for (const z of [287.104, 494.896]) {
      assert.ok(streetOccupied(roads, -625.2188, 38.107, z, width, length * 0.992, height * 1.441))
    }
  }
  assert.ok(stacks > 50)
  ctx.diagnostic(stacks + ' freight rows clear ' + roads.length + ' collector circuits')
})

test('a single pilot clips only distant instances and recovers static and powered poses on a paused turn', () => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const root = new TransformNode('terminal', scene)
  const eye = new FreeCamera('observer', new Vector3(2300, 25, 2000), scene)
  const yard = new Yard(new Works())
  const low = (g) => {
    g.box(0x555555, [0, 1, 0], [2, 2, 5])
    g.lamp([0, 2, 1], 0xfaffff, 1)
  }
  const detailed = (g) => {
    low(g)
    g.box(0xffffff, [0, 1, 0], [1, 1, 2])
  }
  try {
    const tracks = [-700, 550, 50, 1700].map((z, j) => {
      const at = (t) => [0, 0, z + t * (1 + j), 0]
      assignVehicle(at, 'cargo', (t) => (1 + j) * t)
      return at
    })
    yard.motion('driven', low, ...tracks)
    yard.order('fixed', low, ...tracks.map((at) => at(0)))
    yard.detail('fixed', detailed, 77)
    yard.detail('driven', detailed, 77)
    const standing = raiseAtOnce(yard, root, { material: null, apron: null, street: null })
    root.position.set(2300, 25, 2000)
    const pose = (name) => scene.getMeshByName(name + ' • launch facilities')
    const before = pose('driven').getVertexBuffer('world0').getData()
    const fixed = pose('fixed').getVertexBuffer('world0').getData()
    function check(t, back, count, cropped = true) {
      eye.setTarget(new Vector3(2300, 25, back ? 3000 : 1000))
      eye.getViewMatrix(true)
      standing.update(t, cropped)
      for (const name of ['driven', 'fixed']) {
        assert.equal(pose(name).thinInstanceCount, count)
        assert.equal(pose(name + ' • close').thinInstanceCount, 1)
      }
      assert.equal(yard.movingLights.lamps.length, 4)
      const wheel = pose('driven').getVertexBuffer('motorPhase').getData()
      const d = pose('driven').getVertexBuffer('motorDemand').getData()
      const ids = cropped ? (back ? [1, 3] : [0]) : [0, 1, 3]
      for (const [slot, id] of ids.entries()) {
        const at = tracks[id],
          p = at(t)
        assert.equal(before[16 * slot + 14], p[2])
        assert.equal(fixed[16 * slot + 14], at(0)[2])
        const match = new Float32Array(4),
          demand = new Float32Array(4)
        writeDrive(at, t, p, match, 0, demand)
        assert.deepEqual(wheel.slice(slot * 4, slot * 4 + 4), match)
        assert.deepEqual(d.slice(slot * 4, slot * 4 + 4), demand)
      }
    }
    check(1, false, 1)
    check(1, true, 2)
    check(3, false, 1)
    check(1, false, 1)
    check(1, false, 3, false)
  } finally {
    root.dispose()
    assert.equal(scene.meshes.length, 0)
    scene.dispose()
    engine.dispose()
  }
})

test('scanner timing and traction survive seeks and stops on either lane', () => {
  for (const side of [-1, 1]) {
    const c = expressConvoy(side)
    assert.equal(c.inspection.length, 3)
    assert.equal(c.entries.length, 119)
    for (const gate of c.inspection)
      for (const { at, offset, odometer } of c.entries) {
        const t = side * (gate.centre - offset)
        for (const n of [-1, 0, 9]) {
          const t0 = t + n * c.period
          assert.ok(Math.abs(gate.delta(t0)) < 1e-8)
          assert.ok(Math.abs(gate.delta(t0 - 0.8) + 0.8) < 1e-8)
          assert.ok(Math.abs(gate.delta(t0 + 0.8) - 0.8) < 1e-8)
          const a = at(t0),
            b = at(t0 - 0.43)
          assert.ok(Math.abs(a[2] - gate.z) < 1e-6)
          assert.deepEqual(a, b)
          assert.deepEqual(odometer(t0, a), odometer(t0 - 0.43, b))
          const next = at(t0 + 1.45)
          assert.ok(odometer(t0 + 1.45, next)[0] > odometer(t0, a)[0])
        }
      }
  }
  const c = { x: 0, z: 0, width: 8, depth: 200, radius: 8, y: 0 }
  for (const call of [
    { leg: 1, at: 42, speed: 2 },
    { leg: 0, at: 0.1, speed: 0 },
    { leg: 0, at: 100, speed: 3, dwell: 0.5 },
    { leg: 0, at: 100, speed: NaN },
  ])
    assert.throws(() => timetable(c, 11, [call]), RangeError)
})

// Clip actual triangles against the open throat, including wall faces
// with all four corners outside the required clearance.
function checkThroat(
  name,
  { pos, idx },
  [a, b, c, yaw = 0, sx = 1, sy = 1, sz = 1],
  [x, z, u, v],
  solar,
  [from, to] = [-23, 0.1],
) {
  const ca = Math.cos((yaw * Math.PI) / 2),
    sa = Math.sin((yaw * Math.PI) / 2)
  const points = []
  for (let i = 0; i < pos.length; i += 3) {
    const dx = a + pos[i] * sx * ca + pos[i + 2] * sz * sa - x
    const dz = c - pos[i] * sx * sa + pos[i + 2] * sz * ca - z
    points.push([dx * u + dz * v, b + pos[i + 1] * sy, dx * v - dz * u])
  }
  const w = solar ? 16 : 11.69
  const planes = [
    [0, 1, from],
    [0, -1, -to],
    [1, 1, 0.245],
    [1, -1, solar ? -12 : -6.9],
    [2, 1, -w],
    [2, -1, -w],
  ]
  for (let i = 0; i < idx.length; i += 3) {
    let p = [points[idx[i]], points[idx[i + 1]], points[idx[i + 2]]]
    for (const [k, sign, limit] of planes) {
      let q = []
      let previous = p.at(-1),
        last = previous[k] * sign - limit
      for (const point of p) {
        const d = point[k] * sign - limit
        if (d >= 0 !== last >= 0) {
          const f = last / (last - d)
          q.push(previous.map((x, j) => x + (point[j] - x) * f))
        }
        if (d >= 0) q.push(point)
        last = d
        previous = point
      }
      p = q
      if (!p.length) break
    }
    if (p.length) assert.fail(name + ' intrusion at ' + [x, z] + ' local ' + p[0])
  }
}

test('Frost recovery shuttles sit on the slip and rotate below the spreader jaws', () => {
  for (const close of [false, true]) {
    const g = new Works()
    skiff(g, close)
    const { pos } = g.g
    let bottom = Infinity
    for (let j = 0; j < pos.length; j += 3) {
      const [x, y, z] = pos.slice(j, j + 3)
      bottom = Math.min(bottom, y)
      // Inner race at 78 m and hold-down blocks at 81 m. The lowest
      // parked crane jaw is at 40.9 m above the surveyed apron.
      assert.ok(Math.hypot(x, z) < 81 && y < 40.9)
      if (y < 3.56) assert.ok(Math.hypot(x, z) < 69)
    }
    assert.ok(bottom >= 3.42 && bottom <= 3.44)
  }
})

test('Frost shutters and the curved gallery leave clearance at both render distances', (t) => {
  const gateYard = new Yard(new Works())
  iceGates(gateYard)
  const portals = entrances('ice')
  const visited = new Set()
  for (const { name, g, poses, detail } of gateYard.parts()) {
    const close = new Works()
    detail.create(close)
    for (const p of poses) {
      const gate = portals.find(([x, z]) => Math.hypot(p[0] - x, p[2] - z) < 1)
      assert.ok(gate)
      // Include the entire parked shuttle and continue beyond the side
      // galleries to prove the vehicle can reverse down the same route.
      const stop = loadingOffset('ice', gate)
      for (const geometry of [g.g, close.g])
        checkThroat(name, geometry, p, gate, false, [stop - 6.38, stop + 37])
      visited.add(gate)
    }
  }
  assert.equal(visited.size, portals.length)
  t.diagnostic(visited.size + ' surveyed ice freight gates, all open from berth to road')
})

test('Range cargo underpasses and Copper solar halls have real openings at both render distances', (t) => {
  const copper = new Yard(new Works())
  exchange(copper)
  let count = 0
  for (const { name, g, poses, detail } of copper.parts()) {
    if (!name.startsWith('Copper • freight throat ')) continue
    const gate = exchanges.find((x) => name.endsWith(' ' + x.field)).gate
    const close = new Works()
    detail.create(close)
    for (const p of poses)
      for (const geo of [g.g, close.g]) {
        checkThroat(name, geo, p, gate, true)
        count++
      }
  }
  assert.equal(count, 8)
  count = 0
  for (const { name, g, poses, detail } of yard.parts()) {
    const receiving = name.startsWith('Quay • bonded entrance')
    if (
      !receiving &&
      !name.startsWith('Perforated terrace') &&
      name !== 'Overhangs' &&
      name !== 'Freight maglev'
    )
      continue
    const close = new Works()
    if (detail) detail.create(close)
    for (const p of poses) {
      for (const gate of rangeWalls) {
        if (receiving && (gate[0] !== p[0] || gate[1] !== p[2])) continue
        if (
          !receiving &&
          !name.startsWith('Perforated terrace') &&
          Math.hypot(p[0] - gate[0], p[2] - gate[1]) > 88
        )
          continue
        if (receiving) count++
        checkThroat(name, g.g, p, gate, false)
        if (detail) checkThroat(name, close.g, p, gate, false)
      }
    }
  }
  assert.equal(count, 18)
  t.diagnostic('18 underpasses and four 32 × 12 m solar halls to 23 m depth')
})

// The road goes on past the retaining wall. Drive the surveyed lanes of
// generated worlds, which between them open every Range gate, and hold
// each vehicle's body against all fixed triangles beside the road.
test('Range deliveries clear every building between the dock and the open road', (t) => {
  initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
  const gates = entrances('alpine')
  const reach = 130
  const nearby = gates.map(() => [])
  for (const { name, g, poses, tracks, detail } of yard.parts()) {
    if (tracks) continue
    const close = new Works()
    if (detail) detail.create(close)
    for (const { pos, idx } of [g.g, close.g])
      for (const [a, b, c, yaw = 0, sx = 1, sy = 1, sz = 1] of poses) {
        const u = Math.cos((yaw * Math.PI) / 2),
          v = Math.sin((yaw * Math.PI) / 2)
        const points = []
        for (let i = 0; i < pos.length; i += 3)
          points.push([
            a + pos[i] * sx * u + pos[i + 2] * sz * v,
            b + pos[i + 1] * sy,
            c - pos[i] * sx * v + pos[i + 2] * sz * u,
          ])
        for (let i = 0; i < idx.length; i += 3) {
          const face = [points[idx[i]], points[idx[i + 1]], points[idx[i + 2]]]
          const lo = [0, 1, 2].map((k) => Math.min(...face.map((p) => p[k])))
          const hi = [0, 1, 2].map((k) => Math.max(...face.map((p) => p[k])))
          if (lo[1] > 5 || hi[1] < 0.35) continue
          for (const [n, [x, z, p, q]] of gates.entries()) {
            // Lanes stay within 30 m of the gate's axis over this reach.
            const px = x + (p * reach) / 2,
              pz = z + (q * reach) / 2
            const rx = p ? 90 : 30,
              rz = q ? 90 : 30
            if (lo[0] > px + rx || hi[0] < px - rx || lo[2] > pz + rz || hi[2] < pz - rz) continue
            nearby[n].push({ name, face, lo, hi })
          }
        }
      }
  }
  // Body, plus 0.3 m. Kerbs and paint stay below the axles.
  const planes = [
    [0, 1, -2.32],
    [0, -1, -2.32],
    [2, 1, -6.8],
    [2, -1, -6.8],
    [1, 1, 0.35],
    [1, -1, -4.61],
  ]
  const strikes = (face) => {
    let p = face
    for (const [k, sign, limit] of planes) {
      const q = []
      let previous = p.at(-1)
      for (const point of p) {
        const from = previous[k] * sign - limit,
          to = point[k] * sign - limit
        if (from >= 0 !== to >= 0)
          q.push(previous.map((x, j) => x + ((point[j] - x) * from) / (from - to)))
        if (to >= 0) q.push(point)
        previous = point
      }
      p = q
      if (!p.length) return false
    }
    return true
  }
  const visited = new Set()
  let count = 0
  // Which gates have a road depends on the land. On level land with a parcel
  // beyond every gate, all of them do.
  const axis = Float64Array.from({ length: 257 }, (_, i) => (i - 128) * 80)
  const level = withRoads({
    theme: 'alpine',
    seed: 0,
    port: true,
    axis,
    vertices: new Float32Array(axis.length ** 2 * 4).fill(180),
    districts: gates.map(([x, z, u, v], seed) => {
      const [a, b] = [x + u * 910, z + v * 910]
      const blocks = [[a, b, 30, 30, 28]]
      return { x: a, z: b, halfX: 80, halfZ: 80, base: 180, blocks, kind: 'cargo', seed }
    }),
  })
  const lands = [7, 79, 170].map((seed) => {
    const world = worldFor({ mission: 'spaceport', seed })
    const recipe = JSON.stringify(world)
    const { east: axis, vertices } = unpack(landscape(recipe, false, 0, 0))
    const { districts, roads } = decodeSite(site_plan(recipe))
    return { theme: world.theme, seed: world.seed, port: true, districts, roads, axis, vertices }
  })
  for (const data of [level, ...lands]) {
    for (const { lane } of regionalTimetable(data, routes)) {
      const n = gates.indexOf(lane.gate)
      const [gx, gz, u, v] = lane.gate
      visited.add(n)
      let last = -Infinity
      for (let s = 0; s <= lane.duration; s += 0.1) {
        const [x, y, z, turn] = lane.sample(s).pose
        const out = (x - gx) * u + (z - gz) * v
        if (out > reach) break
        if (out - last < 1.4) continue
        last = out
        count++
        const c = Math.cos((turn * Math.PI) / 2),
          k = Math.sin((turn * Math.PI) / 2)
        for (const { name, face, lo, hi } of nearby[n]) {
          if (lo[0] > x + 8 || hi[0] < x - 8 || lo[2] > z + 8 || hi[2] < z - 8) continue
          const local = face.map(([a, b, d]) => [
            (a - x) * c - (d - z) * k,
            b - y,
            (a - x) * k + (d - z) * c,
          ])
          if (strikes(local))
            assert.fail(`${name} blocks gate ${n}, ${out.toFixed(1)} m out, seed ${data.seed}`)
        }
      }
    }
  }
  assert.equal(visited.size, gates.length)
  t.diagnostic(`${visited.size} gates, ${count} vehicle positions to ${reach} m from the wall`)
})

test('regional couriers and line haulers carry real cargo inside two-lane clearances', (t) => {
  let combinations = 0,
    nearTriangles = 0
  for (const site of ['frost', 'copper', 'range'])
    for (const large of [false, true])
      for (let variant = 0; variant < 3; variant++) {
        const counts = [false, true].map((near) => {
          const work = new Works()
          lineHaul(work, site, large, variant, near)
          const { norm, pos, idx } = work.g
          assert.equal(pos.length, norm.length)
          assert.ok(norm.every(Number.isFinite) && pos.every(Number.isFinite))
          for (let k = 0; k < pos.length; k += 3) {
            if (
              Math.abs(pos[k]) > 2.02 ||
              pos[k + 1] > 4.31 ||
              pos[k + 1] < -0.06 ||
              Math.abs(pos[k + 2]) > 6.5
            )
              assert.fail(site + ' ' + large + ' ' + variant + ' ' + near + ' ' + pos.slice(k, k + 3))
          }
          return idx.length / 3
        })
        assert.ok(counts[1] > counts[0])
        nearTriangles = Math.max(nearTriangles, counts[1])
        combinations++
      }
  t.diagnostic(combinations + ' master pairs, peak close model ' + nearTriangles + ' triangles')
})

test('reversible deliveries hold at surveyed stops, stay paved on bends and use measured gaps in Copper traffic', (t) => {
  const axis = Float64Array.from({ length: 257 }, (_, i) => (i - 128) * 80)
  const inner = transit(new Yard(new Works()))
  let count = 0,
    nearest = Infinity
  for (const [theme, g] of [
    ['alpine', 0],
    ['ice', 4],
    ['badlands', 8],
  ]) {
    const [x, z, u, v] = entrances(theme)[g]
    const vertices = new Float32Array(axis.length ** 2 * 4)
    for (let j = 0; j < axis.length; j++)
      for (let i = 0; i < axis.length; i++) {
        const d = (axis[i] - x) * u + (axis[j] - z) * v
        vertices[(j * axis.length + i) * 4] = 180 + Math.max(0, d - 241) * 0.047
      }
    const a = x + u * 940 + v * 147,
      b = z + v * 940 - u * 147
    const districts = [
      {
        kind: 'cargo',
        x: a,
        z: b,
        base: 210,
        halfX: 80,
        halfZ: 80,
        blocks: [[a, b, 30, 30, 31]],
        seed: 14,
      },
    ]
    const data = withRoads({ districts, axis, vertices, theme, seed: 617, port: true })
    const { clearance } = roads(data)
    const jobs = regionalTimetable(data, inner)
    assert.equal(jobs.length, 2, theme)
    for (const { at, slots, period, lane } of jobs) {
      const { gate, stations, hand, duration } = lane
      assert.equal(gate, entrances(theme)[g])
      const out = loadingOffset(theme, gate)
      const [p, , q] = at(slots[0].start).pose
      assert.ok(
        Math.abs(p - x - u * out + v * 5.7 * hand) < 0.11 &&
          Math.abs(q - z - v * out - u * 5.7 * hand) < 0.11,
      )
      for (const { start, end } of slots) {
        assert.ok(end - start > duration * 2)
        assert.ok(at(start - 1).s === 0 && at(end + 1).s === 0)
        assert.ok(at((start + end) * 0.5).s > 780)
      }
      assert.ok(stations.some((k) => Math.abs(k.along) > 0.037))
      for (let t = 0; t < period; t += 0.133) {
        const {
          s,
          pose: [x, y, z],
        } = at(t)
        assert.ok(Math.abs(at(t - period).s - s) < 1e-7)
        assert.ok(clearance(x, z) < -5.6)
        assert.ok(Number.isFinite(y))
        if (theme === 'badlands' && z > -1640)
          for (const vehicle of inner) {
            const q = vehicle(t)
            nearest = Math.min(nearest, Math.hypot(q[0] - x, q[2] - z))
          }
        count++
      }
    }
  }
  assert.ok(nearest > 14 && Number.isFinite(nearest))
  t.diagnostic(
    count + ' delivery probes, minimum Copper crossing separation ' + nearest.toFixed(2) + ' m',
  )
})

// A particular seed may expose just one of sixteen gates. Force a
// receiving parcel beyond every gate to exercise off-seed scheduling.
test('all configurable thresholds dispatch both ways and a saturated loop closes gracefully', (t) => {
  const axis = Float64Array.from({ length: 257 }, (_, i) => (i - 128) * 80)
  const vertices = new Float32Array(axis.length ** 2 * 4)
  for (let i = 0; i < vertices.length; i += 4) vertices[i] = 180
  const actors = transit(new Yard(new Works()))
  const ring = circuits[2][0]
  const start = circuits[0][2] + circuits[1][2]
  const traffic = actors.slice(start, start + circuits[2][2])
  let distance = Infinity,
    lanes = 0
  for (const theme of ['alpine', 'ice', 'badlands']) {
    const gates = entrances(theme)
    const districts = gates.map(([x, z, u, v], i) => {
      const a = x + u * 910,
        b = z + v * 910
      return {
        x: a,
        z: b,
        halfX: 80,
        halfZ: 80,
        base: 180,
        blocks: [[a, b, 30, 30, 28]],
        kind: 'cargo',
        seed: i + 1,
      }
    })
    const data = withRoads({ theme, axis, vertices, port: true, seed: 17, districts })
    const jobs = regionalTimetable(data, actors)
    assert.equal(jobs.length, 2 * gates.length)
    for (const gate of gates)
      assert.deepEqual(
        jobs.filter((j) => j.lane.gate === gate).map((j) => j.lane.hand),
        [-1, 1],
      )
    lanes += jobs.length
    if (theme !== 'badlands') continue
    for (const { lane, at, period } of jobs) {
      const final = lane.stations.at(-1)
      const d = districts[gates.indexOf(lane.gate)]
      assert.ok(Math.abs(d.x - final.x) < d.halfX && Math.abs(d.z - final.z) < d.halfZ)
      for (let t = 0.037; t <= period; t += 0.17) {
        const [x, , z] = at(t).pose
        if (Math.abs(laneDistance(ring, x, z)) > 25) continue
        for (const actor of traffic) {
          const [u, , v] = actor(t)
          distance = Math.min(distance, Math.hypot(x - u, z - v))
        }
      }
    }
    const unavailable = {
      period: jobs[0].period,
      distance: (x, z) => laneDistance(ring, x, z),
      clear: () => false,
    }
    assert.equal(dispatch(jobs[0].lane, 22, unavailable), undefined)
  }
  assert.ok(Number.isFinite(distance) && distance > 17.8)
  t.diagnostic(lanes + ' lanes, closest ring crossing ' + distance.toFixed(2) + 'm')
})

test('banked road batches keep distinct moving poses and headlamps aligned after grade changes', () => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const root = new TransformNode('ramp', scene)
  try {
    const surface = new Yard(new Works())
    const low = (g) => {
      g.box(0x48484a, [0, 1, 0], [2, 2, 5])
      g.lamp([1, 2, 3], 0xfacabe, 1.2)
    }
    for (const j of [-1, 1]) {
      const at = (t) => [3 + t, j, t + 9.5 * j, 0.539 * j, 1, 1, 1, 0.096 * j, 0.102 * Math.cos(t)]
      surface.motion('shuttle', low, at)
    }
    const standing = raiseAtOnce(surface, root, { material: null, apron: null, street: null })
    const mesh = scene.getMeshByName('shuttle • launch facilities')
    assert.equal(mesh.thinInstanceCount, 2)
    const data = mesh.getVertexBuffer('world0').getData()
    let first
    for (const t of [0, 1.7, -5.8, 0]) {
      standing.update(t)
      if (!first) first = data.slice()
      for (let i = 0; i < 2; i++) {
        const m = data.slice(16 * i, 16 * i + 16)
        assert.equal(m[13], 2 * i - 1)
        for (const u of [0, 4, 8])
          for (const v of [0, 4, 8]) {
            const dot = m[u] * m[v] + m[u + 1] * m[v + 1] + m[u + 2] * m[v + 2]
            assert.ok(Math.abs(dot - Number(u === v)) < 1e-6)
          }
        const lamp = surface.movingLights.lamps[i].at
        for (let j = 0; j < 3; j++) {
          const expected = m[j] + 2 * m[j + 4] + 3 * m[j + 8] + m[j + 12]
          assert.ok(Math.abs(expected - lamp[j]) < 1e-6)
        }
      }
    }
    assert.deepEqual(data, first)
  } finally {
    root.dispose()
    scene.dispose()
    engine.dispose()
  }
})

test('replacing a world clears only its own terrain projection', () => {
  const guide = { name: routeMapName },
    scene = { textures: [guide] }
  assert.equal(roadbed(scene), undefined)
  const a = { theme: 'alpine' },
    b = { theme: 'ice' }
  const old = registerRoadbed(guide, a)
  assert.equal(roadbed(scene), a)
  const next = registerRoadbed(guide, b)
  old()
  assert.equal(roadbed(scene), b)
  next()
  assert.equal(roadbed(scene), undefined)
})
