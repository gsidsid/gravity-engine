import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'

// Load the same terminal builders as the browser, without a renderer.
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
  load(url, context, next) {
    if (url.endsWith('/sandbox/port/layout.json'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default ' + readFileSync(new URL(url), 'utf8'),
      }
    return next(url, context)
  },
})
const { planPort } = await import('../src/sandbox/port/planning.ts')
const { planArctic } = await import('../src/sandbox/port/arcticPlanning.ts')
const { planTerminal } = await import('../src/sandbox/copper/planning.ts')
const { serviceCircuits, assignedRole } = await import('../src/sandbox/port/traffic.ts')
const { circuits } = await import('../src/sandbox/copper/plan.ts')
const { frost, railStops } = await import('../src/sandbox/port/arcticPlan.ts')
const { Works } = await import('../src/sandbox/port/kit.ts')
const { writeDrive, unpackBrake } = await import('../src/sandbox/motorpool/traction.ts')
const { dutyOf } = await import('../src/sandbox/dispatch/duties.ts')
const { rangeTrains, frostTrains, lines } = await import('../src/sandbox/dispatch/rail.ts')
const { pitch } = await import('../src/sandbox/dispatch/platforms.ts')
const { cut } = await import('../src/sandbox/dispatch/bores.ts')
const { aprons } = await import('../src/sandbox/berths/reserve.ts')
const { regionalTimetable } = await import('../src/sandbox/port/feeder.ts')
const { initSync, landscape, site_plan } = await import('../src/pkg/gravity.js')
const { unpack } = await import('../src/sandbox/simulation/survey.ts')
const { decodeSite } = await import('../src/sandbox/simulation/sites.ts')
const { worldFor } = await import('../src/sandbox/simulation/worlds.ts')
hooks.deregister()

const plans = { alpine: planPort, ice: planArctic, badlands: planTerminal }
const roads = {
  alpine: serviceCircuits(),
  badlands: circuits.map(([road]) => road),
  ice: [-116, 116].map((x) => ({ x, z: 0, width: 20, depth: 1480, radius: 20, y: 0.093 })),
}
const services = JSON.parse(
  readFileSync(new URL('../src/sandbox/servicing/footprints.json', import.meta.url), 'utf8'),
)
const distance = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2])
const demand = (track, t) => {
  const phase = new Float32Array(4),
    control = new Float32Array(4)
  writeDrive(track, t, track(t), phase, 0, control)
  control[3] = unpackBrake(control[3])[0]
  return [...phase, ...control]
}

test('vehicle duty, wheel travel, stop lamps and service windows replay together', (t) => {
  const count = { alpine: 91, ice: 238, badlands: 218 }
  for (const [site, build] of Object.entries(plans)) {
    const { routes } = build()
    assert.equal(routes.length, count[site])
    let calls = 0
    for (const track of routes) {
      const duty = dutyOf(track)
      const pass = site === 'badlands' && duty.lane === 2
      assert.equal(duty.calls.length, pass ? 0 : site === 'ice' ? 3 : 2)
      const start = demand(track, -17.3)
      for (const { pose, centre, dwell } of duty.calls) {
        calls++
        const from = centre - 0.5 * dwell,
          to = centre + 0.5 * dwell
        const on = demand(track, centre)
        assert.equal(on[7], 1)
        assert.deepEqual(demand(track, centre + 0.21), on)
        assert.ok(demand(track, from - 0.65)[7] > 0.8, 'stop lights before arrival')
        assert.ok(demand(track, to + 0.65)[7] < 0.1, 'stop lights release on departure')
        for (const lap of [0, -3, 301]) {
          const t = centre + lap * duty.period
          assert.ok(distance(track(t + 0.43 * dwell), pose) < 1e-6)
          assert.ok(distance(track(t - 0.43 * dwell), pose) < 1e-6)
          assert.ok(distance(track(t + 6), pose) > 9)
        }
      }
      assert.deepEqual(demand(track, -17.3), start)
    }
    for (const [lane] of roads[site].entries()) {
      const fleet = routes.filter((f) => dutyOf(f).lane === lane)
      const { period, calls } = dutyOf(fleet[0])
      if (!calls.length) continue
      const starts = fleet
        .map((f) => (dutyOf(f).calls[0].centre + period) % period)
        .sort((a, b) => a - b)
      const gaps = starts.map((v, i) => (starts[i + 1] ?? starts[0] + period) - v)
      assert.ok(Math.max(...gaps) > 1.15 * Math.min(...gaps), 'stagger releases')
      assert.ok(Math.min(...gaps) > 7.1)
      // Analytic schedules repeat indefinitely. Check the critical
      // braking interval around both stops, including across the lap.
      let closest = Infinity
      for (const f of fleet)
        for (const { centre } of dutyOf(f).calls)
          for (const t of [centre - 4.6, centre - 3.8, centre, centre + 3.8, centre + 4.6])
            for (const other of fleet)
              if (f !== other) {
                const a = f(t),
                  b = other(t),
                  d = distance(a, b)
                if (Math.cos(((a[3] - b[3]) * Math.PI) / 2) < 0) assert.ok(d > 9.96)
                else closest = Math.min(closest, d)
              }
      assert.ok(closest > 17.5, site + ' ' + lane + ' ' + closest)
    }
    t.diagnostic(site + ' ' + routes.length + ' vehicles, ' + calls + ' service calls')
  }
})

test('rail calls line up every vestibule with the boarding side and lock before departure', (t) => {
  for (const [polar, runs] of [
    [false, rangeTrains()],
    [true, frostTrains()],
  ]) {
    assert.equal(runs.length, 16)
    let stops = 0
    for (const run of runs) {
      const { cars, calls, period, exit } = run
      const expected = polar ? railStops.length : 2 * (lines[run.line].stops.length - 1)
      assert.equal(calls.length, expected)
      const centre = cars[(cars.length - 1) / 2]
      for (const { centre: time, dwell } of calls) {
        const mid = centre(time)
        const along = lines[run.line]
        const stations = polar
          ? railStops
          : along.stops.map((d) => (along.east ? [d, along.z] : [along.x, d]))
        const gap = Math.min(...stations.map(([x, z]) => distance(mid, [x, 0, z])))
        assert.ok(Math.abs(gap - (polar ? 5.82 : 3.79)) < 1e-6)
        for (const [i, f] of cars.entries()) {
          const pose = f(time),
            turn = pose[3] ?? 0
          assert.ok(distance(f(time + 0.49 * dwell), pose) < 1e-6)
          for (const hand of [0, 1]) {
            const at = exit[hand][i],
              door = at(time)
            const a = ((turn + (i === cars.length - 1 ? 2 : 0)) * Math.PI) / 2
            const x = door[0] - pose[0],
              z = door[2] - pose[2]
            assert.ok(Math.abs(x * Math.cos(a) - z * Math.sin(a) - 0.176) < 1e-6)
            assert.ok(Math.abs(x * Math.sin(a) + z * Math.cos(a) - (hand ? 1 : -1) * 1.128) < 1e-6)
            assert.ok(distance(at(time + period * 57), door) < 1e-6)
            for (const dt of [-0.5 * dwell, 0.5 * dwell, 7 + dwell * 0.5])
              assert.ok(distance(at(time + dt), f(time + dt)) < 1e-6)
          }
        }
        stops++
      }
      for (let i = 0; i <= period * 2; i++) {
        const seconds = i * 0.5,
          dt = 0.1
        const a = centre(seconds - dt),
          b = centre(seconds),
          c = centre(seconds + dt)
        const accel = Math.abs(distance(a, b) - distance(b, c)) / (dt * dt)
        assert.ok(accel < 1.232)
        for (let k = 1; k < cars.length; k++) {
          const spacing = distance(cars[k - 1](seconds), cars[k](seconds))
          assert.ok(spacing > pitch - 0.01 && spacing < pitch + 0.001)
        }
        if (polar)
          for (const other of runs) {
            if (run.hand !== other.hand || other === run) continue
            assert.ok(distance(b, other.cars[3](seconds)) > 7 * pitch + 10)
          }
      }
    }
    t.diagnostic((polar ? 'Frost' : 'Range') + ' ' + stops + ' calls verified')
  }
})

test('cutting a section keeps the winding, mapped finish and interpolated vertex attributes', () => {
  const work = new Works(),
    g = work.g
  for (const [x, y] of [
    [-2, -2],
    [2, -2],
    [2, 2],
    [-2, 2],
  ])
    g.vertex([x, y, 0], [0, 0, 1], [0xffffff, x, 6], x / 4 + 0.5, y / 4 + 0.5)
  g.idx.push(0, 1, 2, 0, 2, 3)
  cut(work, [-1, -1, -1], [1, 1, 1])
  let area = 0
  for (let i = 0; i < g.idx.length; i += 3) {
    const [a, b, c] = g.idx.slice(i, i + 3).map((j) => {
      const [x, y] = g.pos.slice(3 * j, 3 * j + 2)
      assert.equal(g.uv[2 * j], x / 4 + 0.5)
      assert.equal(g.uv[2 * j + 1], y / 4 + 0.5)
      assert.equal(g.finish[2 * j], x)
      assert.equal(g.finish[2 * j + 1], 6)
      assert.deepEqual(g.norm.slice(3 * j, 3 * j + 3), [0, 0, 1])
      return [x, y]
    })
    const cross = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    assert.ok(cross > 0)
    area += cross * 0.5
  }
  assert.equal(area, 12)
})

// Continuous swept width on the straights and through the turns. On
// the inside the truck's long ends move away from the kerb; outside
// they add a radius-dependent overhang. Keep the full opening clear
// up to the highest point on any truck or carriage in that lane.
function corridors(site) {
  const probes = roads[site].map((p, i) => ({
    ...p,
    name: 'road ' + i,
    half: p.radius === 5 ? 1.71 : 2.01,
    length: p.radius === 5 ? 4.81 : 6.34,
    lo: p.y + 0.11,
    hi: p.y + 4.29,
  }))
  if (site === 'alpine')
    for (const { index, x, z, east, extent, bed } of lines)
      probes.push({
        name: 'rail ' + index,
        x,
        z,
        width: east ? extent - 1.33 : 6.55,
        depth: east ? 6.55 : extent - 1.33,
        lo: bed + 0.004,
        hi: bed + 4.92,
        half: 0,
        length: 0,
      })
  if (site === 'ice') {
    const { x, z, r, h } = frost.railway
    probes.push({
      name: 'express',
      x: 0,
      z: 0,
      width: x,
      depth: z,
      radius: r,
      half: 8.584,
      length: 11.802,
      lo: h + 0.533,
      hi: h + 5.45,
    })
  }
  for (const p of probes) {
    const r = p.radius
    p.swing = r ? Math.hypot(r + p.half, p.length) - r : 0
    p.distance = (x, z) => {
      const a = x - p.width + r,
        b = z - p.depth + r
      return Math.hypot(Math.max(0, a), Math.max(0, b)) + Math.min(0, Math.max(a, b)) - r
    }
  }
  return probes
}

// Distance to the rounded rectangle is convex. Its maximum over
// a triangle is at a vertex; its minimum over an axis-aligned box
// occurs at the point nearest the rectangle's centre. These bounds
// cheaply reject static faces on both sides, even on the polar ring.
function blocked(p, x0, z0, x1, z1, x2, z2) {
  const dx = Math.max(0, Math.min(x0, x1, x2), -Math.max(x0, x1, x2))
  if (dx > p.width + p.swing) return false
  const dz = Math.max(0, Math.min(z0, z1, z2), -Math.max(z0, z1, z2))
  if (dz > p.depth + p.swing) return false
  if (!p.radius) return true
  const u = Math.max(Math.abs(x0), Math.abs(x1), Math.abs(x2)),
    v = Math.max(Math.abs(z0), Math.abs(z1), Math.abs(z2))
  const straight = u < p.width - p.radius - p.length || v < p.depth - p.radius - p.length
  if (p.distance(dx, dz) > (straight ? p.half : p.swing)) return false
  if (p.distance(u, v) < -p.half) return false
  // A long chord outside a turn can overlap the box even though
  // its tangent plane separates the entire face from the sweep.
  const x = (x0 + x1 + x2) / 3,
    z = (z0 + z1 + z2) / 3
  const a = p.width - p.radius,
    b = p.depth - p.radius
  const nx = Math.sign(x) * Math.max(0, Math.abs(x) - a)
  const nz = Math.sign(z) * Math.max(0, Math.abs(z) - b)
  const limit = a * Math.abs(nx) + b * Math.abs(nz) + (p.radius + p.swing) * Math.hypot(nx, nz)
  if (Math.min(x0 * nx + z0 * nz, x1 * nx + z1 * nz, x2 * nx + z2 * nz) > limit) return false
  return [
    p.distance(Math.abs(x0), Math.abs(z0)),
    p.distance(Math.abs(x1), Math.abs(z1)),
    p.distance(Math.abs(x2), Math.abs(z2)),
  ].some((d) => d >= -p.half)
}

function vertices(geo, [x, y, z, turn = 0, sx = 1, sy = 1, sz = 1], points) {
  const a = (turn * Math.PI) / 2,
    c = Math.cos(a),
    s = Math.sin(a)
  const { pos } = geo
  for (let i = 0; i < pos.length; i += 3) {
    points[i] = x + c * sx * pos[i] + s * sz * pos[i + 2]
    points[i + 1] = y + sy * pos[i + 1]
    points[i + 2] = z - s * sx * pos[i] + c * sz * pos[i + 2]
  }
}

// Probe both the distance mesh and the first-person replacement, with the
// actual scales and rotations supplied by the terminal, not plot boxes.
function clearStatic(geo, poses, name, probes) {
  const { idx, pos } = geo
  const points = new Float64Array(pos.length)
  let u = 0,
    v = 0,
    low = Infinity,
    high = -Infinity
  for (let i = 0; i < pos.length; i += 3) {
    u = Math.max(u, Math.abs(pos[i]))
    v = Math.max(v, Math.abs(pos[i + 2]))
    low = Math.min(low, pos[i + 1])
    high = Math.max(high, pos[i + 1])
  }
  for (const pose of poses) {
    const [x, y, z, , sx = 1, sy = 1, sz = 1] = pose
    const r = Math.hypot(u * sx, v * sz)
    const nearby = probes.filter((p) => {
      if (y + high * sy < p.lo || y + low * sy > p.hi) return false
      const dx = Math.abs(x - p.x),
        dz = Math.abs(z - p.z)
      if (!p.radius) return dx <= p.width + r && dz <= p.depth + r
      return p.distance(dx, dz) <= r + p.swing && p.distance(dx, dz) >= -r - p.half
    })
    if (!nearby.length) continue
    vertices(geo, pose, points)
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i] * 3,
        b = idx[i + 1] * 3,
        c = idx[i + 2] * 3
      const hi = Math.max(points[a + 1], points[b + 1], points[c + 1]),
        lo = Math.min(points[a + 1], points[b + 1], points[c + 1])
      for (const p of nearby) {
        if (hi < p.lo || lo > p.hi) continue
        if (
          blocked(
            p,
            points[a] - p.x,
            points[a + 2] - p.z,
            points[b] - p.x,
            points[b + 2] - p.z,
            points[c] - p.x,
            points[c + 2] - p.z,
          )
        )
          assert.fail(
            name +
              ' at ' +
              pose +
              ' crosses ' +
              p.name +
              ' near ' +
              [a, b, c].map((i) => points.slice(i, i + 3).join()).join(' / '),
          )
      }
    }
  }
}

for (const [site, build] of Object.entries(plans))
  test(site + ' full road and rail sweeps clear the actual geometry and service manifests', (t) => {
    const { works, yard } = build()
    const probes = corridors(site)
    let count = 0
    for (const { name, g, poses, tracks, detail } of [
      ...yard.parts(),
      { name: 'ground', g: works, poses: [[0, 0, 0]] },
    ]) {
      if (tracks) {
        const moving = new Set(tracks.filter(assignedRole).map((f) => probes[dutyOf(f).lane]))
        // Check the assumptions used to reserve the swept width against
        // the shipped high- and low-detail models, right down to mirrors.
        if (name.startsWith('Express shuttles') || name.startsWith('Frost • express ')) {
          moving.add({ half: 2.748, length: 11.802, lo: 0, hi: 4.92, y: 0 })
        }
        if (name.startsWith('Express • platform leaf')) {
          moving.add({ half: 2.748 - 0.176, length: 11.802 - 1.128, lo: 0, hi: 4.92, y: 0 })
        }
        if (!moving.size) continue
        const close = new Works()
        if (detail) detail.create(close)
        for (const geo of [g.g, close.g])
          for (const lane of moving) {
            for (let k = 0; k < geo.pos.length; k += 3) {
              if (
                Math.abs(geo.pos[k]) > lane.half ||
                geo.pos[k + 1] > lane.hi - lane.y ||
                Math.abs(geo.pos[k + 2]) > lane.length
              )
                assert.fail(name + ' exceeds reserved dimensions at ' + geo.pos.slice(k, k + 3))
            }
          }
        continue
      }
      clearStatic(g.g, poses, name, probes)
      if (detail) {
        const close = new Works()
        detail.create(close)
        clearStatic(close.g, poses, name + ' near', probes)
      }
      count += poses.length
    }
    for (const [x, z, u, v, y, h, id, part, q] of services[site]) {
      const corners = { pos: [u, 0, v, u, 0, -v, -u, 0, -v, -u, 0, v], idx: [0, 1, 2, 0, 2, 3] }
      clearStatic(
        corners,
        [[x, y, z, q]],
        id + ' ' + part,
        probes.filter((p) => y + h >= p.lo).map((p) => ({ ...p, lo: p.lo - h })),
      )
    }
    t.diagnostic(count + ' placed objects and ' + services[site].length + ' service footprints')
  })

function clearService(pose, [x, z, u, v, y, h, id, part, q]) {
  const [a, b, c, turn] = pose
  if (Math.abs(a - x) > 16 || Math.abs(c - z) > 16 || b > y + h + 0.45 || b + 4.81 < y) return
  // Separating axes of the two right-handed oriented footprints.
  // Include the largest road master and half a sample of travel.
  const car = turn * Math.PI * 0.5,
    box = q * Math.PI * 0.5
  for (const angle of [car, box]) {
    const dx = Math.cos(angle) * (a - x) - Math.sin(angle) * (c - z)
    const dz = Math.sin(angle) * (a - x) + Math.cos(angle) * (c - z)
    const ca = Math.abs(Math.cos(car - angle)),
      sa = Math.abs(Math.sin(car - angle))
    const cb = Math.abs(Math.cos(box - angle)),
      sb = Math.abs(Math.sin(box - angle))
    if (Math.abs(dx) > 2.32 * ca + 7.25 * sa + u * cb + v * sb) return
    if (Math.abs(dz) > 7.25 * ca + 2.32 * sa + v * cb + u * sb) return
  }
  assert.fail(id + ' ' + part + ' occupies delivery lane near ' + pose.join())
}

test('charted service crews and equipment stay clear of both loaded and returning district traffic', (t) => {
  initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
  for (const mission of ['spaceport', 'dustport', 'snowport']) {
    let lanes = 0,
      samples = 0
    for (const seed of [7, 79, 170]) {
      const world = worldFor({ mission, seed })
      const recipe = JSON.stringify(world)
      const { east: axis, vertices } = unpack(landscape(recipe, false, 0, 0))
      const { districts, roads } = decodeSite(site_plan(recipe))
      const data = { theme: world.theme, seed: world.seed, port: true, districts, roads, axis, vertices }
      const stands = aprons(data.theme, districts)
      for (const { lane } of regionalTimetable(data, plans[data.theme]().routes)) {
        const { x, z } = lane.stations.at(-1)
        assert.ok(
          stands.some((s) => s.gate === lane.gate && Math.hypot(s.x - x, s.z - z) < 20) ||
            districts.some((d) => Math.abs(d.x - x) <= d.halfX + 18 && Math.abs(d.z - z) <= d.halfZ + 18),
          'every lane ends at an apron or a district',
        )
        const close = services[data.theme].filter(([x, z]) =>
          lane.stations.some((s) => Math.abs(s.x - x) < 24 && Math.abs(s.z - z) < 24),
        )
        for (let i = 0; i <= Math.ceil(lane.duration * 12); i++) {
          const { pose } = lane.sample(Math.min(lane.duration, i / 12))
          for (const row of close) clearService(pose, row)
          samples++
        }
        lanes++
      }
    }
    assert.ok(lanes > 0)
    t.diagnostic(mission + ' ' + lanes + ' lanes, ' + samples + ' truck poses')
  }
})
