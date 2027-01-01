// Node 24, no graphics device or map package. Inspect the exact indexed
// chassis and lamp anchors that the terminal issues to Babylon.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/[.](ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
  load(url, context, next) {
    if (url.endsWith('/sandbox/port/layout.json')) {
      const data = JSON.parse(readFileSync(new URL(url), 'utf8'))
      return { format: 'module', source: 'export default ' + JSON.stringify(data), shortCircuit: true }
    }
    return next(url, context)
  },
})
const { motor, roles, fleet } = await import('../src/sandbox/motorpool/index.ts')
const { apronCells, responseCells } = await import('../src/sandbox/citykit/mobility/motor/apronGlass.ts')
const { dutyOf, relativeTime } = await import('../src/sandbox/dispatch/duties.ts')
const { frames, steerLock } = await import('../src/sandbox/motorpool/chassis.ts')
const { phases, writeDrive, unpackBrake } = await import('../src/sandbox/motorpool/traction.ts')
const { Works } = await import('../src/sandbox/port/kit.ts')
const { Yard } = await import('../src/sandbox/port/fabrication.ts')
const { contact } = await import('../src/sandbox/port/beams.ts')
const { raiseAtOnce } = await import('../src/sandbox/port/raise.ts')
const { traffic, timetable, assignVehicle, assignedRole } =
  await import('../src/sandbox/port/traffic.ts')
hooks.deregister()

const close = (a, b, d = 1e-8) => assert.ok(Math.abs(a - b) <= d, a + ' ≠ ' + b + ' ± ' + d)
function build(role, options) {
  const works = new Works()
  motor(works, role, options)
  return works
}

// A cab can straddle the centre line even when its seat is off centre.
// Check the windscreen and both side panes against the aperture schedule.
function inspectGlazing(role, variant, { pos, norm, uv, idx }) {
  const { pilot, relief, high, plow } = responseCells
  const cells = {
    tanker: [[apronCells.tanker, -0.462]],
    tug: [[apronCells.tug, 0.453]],
    crane: [[apronCells.crane, -0.786]],
    plow: [[plow, 0]],
    service: [
      [[pilot, -0.698], [relief, 0.698]],
      [[pilot, 0.698], [high, -0.698]],
      [[pilot, -0.698]],
    ][variant % 3],
    cargo: [],
    carrier: [],
  }[role]
  const panes = new Map()
  for (const i of idx) {
    const u = uv[2 * i], v = uv[2 * i + 1]
    const glass = v <= -10 + 1e-8 && v >= -11 - 1e-8
    if (!cells.length && pos[3 * i + 1] > 1.8)
      assert.ok(!glass && !(v <= -20 && v >= -21), role + ' must be remotely operated')
    // Low scanner lenses share the laminate V band. Cab U reserves
    // four slots per cell, for front, left, right and a spare.
    if (!glass || u < 0.75) continue
    const slot = Math.floor((u - 0.75) * 128)
    if (!panes.has(slot)) panes.set(slot, [])
    panes.get(slot).push(i)
  }
  assert.equal(panes.size, 3 * cells.length, role + ' crew glazing')
  const shift = role === 'plow' ? [0, -0.134, 0.138, 0][variant % 4] : 0
  const lift = role === 'plow' ? [0.038, 0.171, 0.09, -0.074][variant % 4] : 0
  for (const [c, center] of cells) {
    for (const [pane, side] of [0, -1, 1].entries()) {
      const slot = 4 * c.id + pane
      const indices = panes.get(slot)
      assert.equal(indices?.length, 6, role + ' pane ' + slot)
      const corners = new Set()
      for (const i of indices) {
        const [x, y, z] = pos.slice(3 * i, 3 * i + 3)
        const top = y > c.sill + lift + c.rise / 2
        const front = top ? c.visor : c.front
        const end = side ? z > shift + (c.back + front) / 2 : x > center
        corners.add(Number(top) * 2 + Number(end))
        close(x, center + (side || (end ? 1 : -1)) * c.half)
        close(y, lift + (top ? c.head : c.sill))
        close(z, shift + (side && !end ? c.back : front))
        close(norm[3 * i], side)
        close(norm[3 * i + 1], side ? 0 : Math.SQRT1_2)
        close(norm[3 * i + 2], side ? 0 : Math.SQRT1_2)
        const u = side ? (z - shift - c.back) / c.span : Number(end)
        close(uv[2 * i], 0.75 + (slot + 0.125 + 0.75 * u) / 128)
        close(uv[2 * i + 1], -10 - Number(top))
      }
      assert.equal(corners.size, 4, role + ' pane corners')
    }
  }
}

function inspect(role, detail, variant, site = 'range', paint) {
  const w = build(role, { detail, variant, site, paint })
  const { pos: p, norm: n, idx: i } = w.g,
    triangles = i.length / 3
  assert.ok(Number.isInteger(triangles) && triangles > 0)
  assert.ok(triangles <= (detail === 'near' ? 65000 : 5000), role + ' triangle budget ' + triangles)
  inspectGlazing(role, variant, w.g)
  assert.equal(w.lamps.length, 5)
  assert.equal(w.lamps.filter((l) => l.mode === 1).length, 1)
  assert.ok(w.lamps.every((l) => l.at.every(Number.isFinite) && l.size > 0))
  assert.equal(n.length, p.length)
  const extent = [0, 0, 0]
  const ends = [Infinity, Infinity]
  let minimum = Infinity
  for (let j = 0; j < p.length; j += 3) {
    close(Math.hypot(n[j], n[j + 1], n[j + 2]), 1)
    for (let k = 0; k < 3; k++) extent[k] = Math.max(extent[k], Math.abs(p[j + k]))
    minimum = Math.min(minimum, p[j + 1])
    ends[p[j] > 0 ? 1 : 0] = Math.min(ends[p[j] > 0 ? 1 : 0], p[j + 1])
  }
  const carrier = role === 'carrier'
  assert.ok(
    extent[0] <= (carrier ? 1.95 : 1.68) &&
      extent[1] <= (carrier ? 4.25 : 4.35) &&
      extent[2] <= (carrier ? 6.25 : 4.875),
    role + ' envelope ' + extent,
  )
  close(minimum, 0)
  for (const a of ends) close(a, 0)
  for (let j = 0; j < i.length; j += 3) {
    const a = i[j] * 3,
      b = i[j + 1] * 3,
      c = i[j + 2] * 3
    const x = p[b] - p[a],
      y = p[b + 1] - p[a + 1],
      z = p[b + 2] - p[a + 2]
    const u = p[c] - p[a],
      v = p[c + 1] - p[a + 1],
      w = p[c + 2] - p[a + 2]
    const A = y * w - z * v,
      B = z * u - x * w,
      C = x * v - y * u
    assert.ok(Math.hypot(A, B, C) > 1e-9, 'missing index or collapsed triangle')
    assert.ok(A * n[a] + B * n[a + 1] + C * n[a + 2] < 0, 'unexpected winding at ' + j / 3)
  }
  return { extent, triangles, lamps: w.lamps }
}

function inspectSwap(role, variant, site, paint) {
  const road = inspect(role, 'road', variant, site, paint)
  const near = inspect(role, 'near', variant, site, paint)
  for (let j = 0; j < 3; j++) close(road.extent[j], near.extent[j], 0.09)
  assert.deepEqual(road.lamps, near.lamps)
  return [road.triangles, near.triangles]
}

for (const role of roles) {
  test(role + ' preserves wheel contact, facing, dimensions and optics through a detail swap', (t) => {
    const counts = []
    const variants =
      role === 'plow' ? [0, 1, 2, 3] : ['service', 'carrier', 'cargo'].includes(role) ? [0, 1, 2] : [0]
    for (const variant of variants) counts.push(inspectSwap(role, variant))
    t.diagnostic('Road and close triangles ' + JSON.stringify(counts))
  })
}

// Stock issues differ by terminal. Check the actual near/road pairs, as
// payload variations and site-specific ice protection change clearance.
for (const [site, count] of [
  ['frost', 17],
  ['copper', 21],
]) {
  test(site + ' stock preserves clearance, facing, road contact and optical anchors', (t) => {
    let roadPeak = 0,
      nearPeak = 0
    for (let i = 0; i < count; i++) {
      const { role, variant, paint } = fleet(site, i)
      const [road, near] = inspectSwap(role, variant, site, paint)
      roadPeak = Math.max(roadPeak, road)
      nearPeak = Math.max(nearPeak, near)
    }
    t.diagnostic(count + ' stock pairs, peak road/close triangles ' + roadPeak + '/' + nearPeak)
  })
}

// The first convoy samples only four plows. Sweep the four bridge and
// three projector issues together, plus every tanker load.
test('Frost road and close budgets hold across the full plow and tanker issue cycles', (t) => {
  for (const [role, count] of [['plow', 12], ['tanker', 3]]) {
    const counts = []
    for (let i = 0; i < count; i++) {
      const { variant, paint } = fleet('frost', i, role)
      counts.push(inspectSwap(role, variant, 'frost', paint)[0])
    }
    t.diagnostic(role + ' road triangles ' + counts.join(', '))
  }
})

test('reversed bay placements rotate geometry and tracked lamps together without touching neighbors', () => {
  const base = build('service', { detail: 'road', variant: 3 })
  const lot = build('tanker', { detail: 'road' })
  const initial = lot.g.pos.slice()
  const first = lot.lamps.length
  motor(lot, 'service', { detail: 'road', variant: 3, x: 14, z: -27, s: -1 })
  assert.deepEqual(lot.g.pos.slice(0, initial.length), initial)
  const points = lot.g.pos.slice(initial.length)
  for (let j = 0; j < points.length; j += 3) {
    close(points[j], 14 - base.g.pos[j])
    close(points[j + 1], base.g.pos[j + 1])
    close(points[j + 2], -27 - base.g.pos[j + 2])
  }
  for (const [
    j,
    {
      at: [x, y, z],
    },
  ] of base.lamps.entries())
    assert.deepEqual(lot.lamps[first + j].at, [14 - x, y, -27 - z])
  const acts = build('crane', { heightLimit: 3.57 })
  for (let j = 1; j < acts.g.pos.length; j += 3)
    assert.ok(acts.g.pos[j] >= 0 && acts.g.pos[j] <= 3.570001)
  for (const o of [{ heightLimit: 1 }, { x: NaN }, { z: Infinity }, { s: 0 }])
    assert.throws(() => motor(lot, 'cargo', o))
  assert.equal(lot.g.pos.length, initial.length + points.length)
})

test('the Range 04 convoy shares role-specific masters and scrubs to the original pose', (t) => {
  const yard = new Yard(new Works())
  const motions = traffic(yard)
  const names = new Set(),
    seen = new Set()
  let triangles = 0
  for (const { name, g, poses, tracks } of yard.parts()) {
    if (!tracks) continue
    names.add(name)
    for (const [i, track] of tracks.entries()) {
      assert.ok(!seen.has(track))
      seen.add(track)
      assert.equal(assignedRole(track), name.split(' • ')[1].split(' ')[0])
      assert.deepEqual(poses[i], track(0))
      const snapshot = track(5)
      const later = track(6)
      if (Math.hypot(later[0] - snapshot[0], later[2] - snapshot[2]) <= 0.1) {
        const { period, calls } = dutyOf(track)
        assert.ok(
          calls.some(
            ({ centre, dwell, pose }) =>
              Math.abs(relativeTime(5.5, centre, period)) <= dwell / 2 &&
              Math.hypot(pose[0] - snapshot[0], pose[2] - snapshot[2]) <= 0.1,
          ),
        )
      }
      const released = track(10)
      assert.ok(Math.hypot(released[0] - snapshot[0], released[2] - snapshot[2]) > 5)
      assert.deepEqual(track(5), snapshot)
    }
    assert.ok(g.g.idx.length / 3 <= 5000)
    triangles += g.g.idx.length / 3
  }
  assert.equal(seen.size, motions.length)
  assert.ok(names.size >= 7 && names.size <= 12)
  assert.ok(seen.size > names.size * 4)
  t.diagnostic(
    names.size + ' prototypes for ' + seen.size + ' vehicles, ' + triangles + ' unique triangles',
  )
})

test('the Babylon fleet changes detail in place, reuses close meshes and tracks headlight offsets', (t) => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const root = new TransformNode('yard', scene)
  const eye = new FreeCamera('observer', new Vector3(0, 1200, 0), scene)
  const yard = new Yard(new Works())
  const motions = traffic(yard)
  const spots = contact(scene, root, motions)
  try {
    const expected = []
    const pools = scene.getMeshByName('Surface • moving light pools')
    const chassis = pools.getVerticesData('chassis')
    for (const { name, tracks, g, detail } of yard.parts()) {
      if (!tracks) continue
      assert.ok(detail)
      const head = g.lamps.find((l) => l.at[2] > 0 && !l.mode)
      const rear = g.lamps.find((l) => l.at[2] < 0 && !l.mode)
      for (const track of tracks) {
        const i = motions.indexOf(track)
        const [w, nose, tail] = chassis.slice(12 * i, 12 * i + 3)
        close(nose + 0.073, head.at[2], 1e-5)
        close(tail - 0.023, rear.at[2], 1e-5)
        close(w - 0.387, Math.abs(head.at[0]), 1e-5)
      }
      const cone = pools.getVerticesData('cone')
      const axle = pools.getVerticesData('axle')
      for (const track of tracks) {
        const j = motions.indexOf(track)
        assert.ok(cone[16 * j + 3] > 0 && cone[16 * j + 3] < chassis[12 * j])
        assert.ok(axle[16 * j] < 0 && axle[16 * j + 1] < 100)
      }
      expected.push({ name, tracks, radius: detail.radius })
    }
    const standing = raiseAtOnce(yard, root, { material: null, apron: null, street: null })
    root.position.set(-37, 15, -53)
    root.rotation.y = 0.36
    const transform = root.computeWorldMatrix(true)
    const checked = new WeakSet()
    let spare = Infinity
    function clearance(mesh, role, pivot) {
      if (pivot <= 0 || checked.has(mesh)) return
      checked.add(mesh)
      const p = mesh.getVerticesData('position')
      const tag = mesh.getVerticesData('uv')
      const gauge = role === 'carrier' ? 1.95 : 1.68
      let sweep = 0
      // Bound every wheel vertex over a complete revolution and both
      // steering locks, using the uploaded spin centre of that vertex.
      for (let i = 0, j = 0; i < tag.length; i += 2, j += 3) {
        const v = tag[i + 1]
        if (v >= -23.5 || v <= -43) continue
        const dx = Math.abs(Math.abs(p[j]) - pivot)
        const r = Math.hypot(p[j + 1] - tag[i] * 4, p[j + 2] + 32 + v)
        const a = Math.min(steerLock, Math.atan2(r, dx))
        sweep = Math.max(sweep, pivot + dx * Math.cos(a) + r * Math.sin(a))
      }
      assert.ok(sweep > pivot && sweep <= gauge, role + ' swivel exceeds gauge at ' + sweep)
      spare = Math.min(spare, gauge - sweep)
    }
    function approach(when, point) {
      const eyeAt = new Vector3(...point.slice(0, 3))
      eye.position.copyFrom(Vector3.TransformCoordinates(eyeAt, transform))
      eye.getViewMatrix(true)
      standing.update(when)
      spots.update(when)
      let total = 0
      for (const { name, tracks, radius } of expected) {
        const count = tracks.filter((f) => {
          const [x, y, z] = f(when)
          return Math.hypot(x - eyeAt.x, y - eyeAt.y, z - eyeAt.z) < radius
        }).length
        const road = scene.getMeshByName(name + ' • launch facilities')
        const detail = scene.getMeshByName(name + ' • close • launch facilities')
        assert.equal(road.isVisible ? road.thinInstanceCount : 0, tracks.length - count)
        assert.equal(detail?.isVisible ? detail.thinInstanceCount : 0, count)
        // The two instance buffers are compacted in source order. A
        // near/far handoff cannot borrow a neighbour's wheel rotation.
        const slot = [0, 0]
        for (const track of tracks) {
          const pose = track(when)
          const tier =
            Math.hypot(pose[0] - eyeAt.x, pose[1] - eyeAt.y, pose[2] - eyeAt.z) < radius ? 1 : 0
          const mesh = tier ? detail : road
          const data = mesh.getVertexBuffer('motorPhase').getData()
          const state = mesh.getVertexBuffer('motorDemand').getData()
          const expectedPhase = new Float32Array(4)
          const expectedDemand = new Float32Array(4)
          writeDrive(track, when, pose, expectedPhase, 0, expectedDemand)
          clearance(mesh, assignedRole(track), expectedDemand[0])
          const start = 4 * slot[tier]++
          assert.deepEqual(data.slice(start, start + 4), expectedPhase)
          assert.deepEqual(state.slice(start, start + 4), expectedDemand)
        }
        if (detail?.isVisible) {
          const tag = detail.getVerticesData('uv')
          assert.ok(
            tag.some((v, j) => j % 2 && v < -26 && v > -40),
            'wheel centre never reached shader',
          )
          if (name.includes('cargo') || name.includes('tug'))
            assert.ok(
              tag.some((v, j) => j % 2 && v < -51 && v > -84),
              'no animated track shoes',
            )
          assert.ok(
            tag.some((v, j) => j % 2 && v <= -22 && v >= -23),
            'no amber repeaters',
          )
          if (name.includes('cargo')) {
            const stations = new Set()
            for (let j = 1; j < tag.length; j += 2)
              if (tag[j] < -84) stations.add(Math.round((-90 - tag[j]) * 1000))
            assert.deepEqual(
              [...stations].sort((a, b) => a - b),
              [-479, 733, 1895],
            )
          }
        }
        total += count
      }
      assert.equal(yard.movingLights.lamps.length, motions.length * 5)
      const p = pools.getVerticesData('position')
      const uv = pools.getVerticesData('uv')
      for (const [i, track] of motions.entries()) {
        const [x, y, z, turn] = track(when)
        const u = uv[8 * i],
          v = uv[8 * i + 1],
          a = (turn * Math.PI) / 2
        close(p[12 * i], x + u * Math.cos(a) + v * Math.sin(a), 0.00015)
        close(p[12 * i + 1], y + 0.036, 0.00015)
        close(p[12 * i + 2], z - u * Math.sin(a) + v * Math.cos(a), 0.00015)
      }
      return total
    }
    const far = [0, 1200, 0]
    assert.equal(approach(0, far), 0)
    for (const { tracks } of expected) assert.ok(approach(31, tracks[0](31)) > 0)
    const count = scene.meshes.length
    // Eight close masters can stay in the detail cache, plus any further
    // visible masters. Replay may replace one, never accumulate old meshes.
    assert.equal(approach(31, far), 0)
    assert.ok(approach(1903, motions[0](1903)) > 0)
    assert.ok(approach(0, motions[0](0)) > 0)
    assert.ok(scene.meshes.length <= count + 1)
    const detail = scene.meshes.filter((mesh) => mesh.name.includes('• close •'))
    assert.ok(detail.length <= Math.max(8, detail.filter((mesh) => mesh.isVisible).length))
    assert.equal(new Set(detail.map((mesh) => mesh.name)).size, detail.length)
    t.diagnostic(expected.length + ' close masters across ' + motions.length + ' moving placements')
    t.diagnostic(
      'Minimum lateral clearance at full lock across Range road and near wheels ' + spare + ' m',
    )
  } finally {
    spots.dispose()
    root.dispose()
    scene.dispose()
    engine.dispose()
  }
})

// Inspect geometry rather than paint names. A longitudinal profile of the
// uppermost skin and the actual contact patches must distinguish each role
// even when all seven have the same corporate finish.
test('distinct split/offset/uncrewed roofs and drive layouts survive distance reduction', () => {
  const roofs = new Set(),
    drives = new Set()
  for (const role of roles) {
    const { tail, nose } = frames[role]
    const { g } = build(role, { paint: 0x898989, detail: 'road', variant: 1 })
    inspectGlazing(role, 1, g)
    const { pos } = g
    const roof = Array(20).fill(0)
    const wheels = new Set()
    for (let i = 0; i < pos.length; i += 3) {
      const [, y, z] = pos.slice(i, i + 3)
      const j = Math.max(0, Math.min(19, Math.floor((20 * (z - tail)) / (nose - tail))))
      roof[j] = Math.max(roof[j], Math.round(y / 0.15))
      if (y < 0.005) wheels.add(j)
    }
    const profile = roof.join(' ')
    assert.ok(!roofs.has(profile), role + ' has a duplicate silhouette')
    roofs.add(profile)
    drives.add([...wheels].sort((a, b) => a - b).join())
  }
  assert.ok(drives.size >= 4)
})

// Read actual glass and light-emitting surfaces from the road model. A
// change of paint, an aerial, or a differently tessellated bolt cannot
// distinguish a crew compartment or a projector pattern here.
test('crew sight lines, cabin rake and projector patterns survive a common repaint', () => {
  const signatures = new Set()
  for (const role of roles) {
    const glazing = new Set(),
      optics = new Set()
    const count = role === 'plow' ? 4 : 3
    for (let variant = 0; variant < count; variant++) {
      const {
        g: { pos, uv },
      } = build(role, { paint: 0x808080, site: 'range', variant, detail: 'road' })
      const { nose, half } = frames[role]
      const mask = new Set(),
        lights = new Set()
      let left = -Infinity,
        right = -Infinity
      for (let i = 0; i < pos.length; i += 3) {
        const x = pos[i],
          y = pos[i + 1],
          z = pos[i + 2]
        const k = Math.floor((-uv[(2 * i) / 3 + 1] - 4) / 2 + 0.025)
        if ((k === 3 || k === 8) && y > 1.85 && z > 0) {
          mask.add([x, y, z].map((v) => Math.round(v * 6)).join())
          if (x < 0) left = Math.max(z, left)
          if (x > 0) right = Math.max(z, right)
        }
        if ((k === 4 || k === 5) && x > 0 && y < 1.315 && z > nose + 0.02) {
          lights.add([k, Math.round(1000 * (x - half)), Math.round(1000 * y)].join())
        }
      }
      if (role === 'service') {
        // One solo winch carrier and two handed, staggered pilot layouts.
        if (variant === 2) {
          assert.ok(left > 4)
          assert.equal(right, -Infinity)
        } else assert.ok((variant === 0 ? left - right : right - left) > 0.5)
      }
      if (role === 'plow') assert.ok(left > 2.4 && right > 2.4)
      glazing.add([...mask].sort().join('|'))
      assert.ok(lights.size >= 4)
      optics.add([...lights].sort().join('|'))
      if (variant === 0) signatures.add([...lights].sort().join('|'))
    }
    if (role === 'plow' || role === 'service') assert.equal(glazing.size, count)
    assert.ok(optics.size >= 3, role + ' projectors')
  }
  assert.equal(signatures.size, roles.length)
})

test('cargo forks have an open capture slot ahead of the capstan across all loads', () => {
  for (const detail of ['near', 'road'])
    for (const variant of [0, 1, 2]) {
      const {
        g: { pos },
      } = build('cargo', { variant, detail })
      const sides = new Set()
      for (let i = 0; i < pos.length; i += 3) {
        const x = pos[i],
          y = pos[i + 1],
          z = pos[i + 2]
        if (z > 3.671 && y > 0.61) {
          assert.ok(Math.abs(x) > 0.285, 'cargo drawbar obstructed at ' + [x, y, z])
          if (Math.abs(x) < 0.866 && y < 1.014) sides.add(Math.sign(x))
        }
      }
      assert.equal(sides.size, 2)
    }
})

test('terminal service kits change physical geometry and fleet assignment replays', () => {
  for (const role of roles) {
    const shapes = new Set()
    for (const site of ['range', 'copper', 'frost']) {
      const award = fleet(site, 0, role)
      assert.deepEqual(fleet(site, 0, role), award)
      assert.equal(award.role, role)
      assert.equal(award.site, site)
      const {
        g: { pos },
      } = build(role, { site, variant: 0, paint: 0x43494d, detail: 'road' })
      shapes.add(JSON.stringify(pos))
    }
    assert.equal(shapes.size, 3, role)
  }
})

const tau = Math.PI * 2
function wrap(x, period = tau) {
  return x - period * Math.round(x / period)
}

test('drive and closed belts roll the actual inner and outer distances through braking, laps and reverse replay', (t) => {
  const c = { x: 100, z: -42, width: 42, depth: 169, radius: 13.25, y: 0.12 }
  const clock = timetable(c, 17)
  const length = 4 * (c.width + c.depth - 2 * c.radius) + tau * c.radius
  let worst = 0,
    measurements = 0
  for (const direction of [-1, 1]) {
    const turn = (time) => {
      const pose = clock.at(time * direction)
      if (direction < 0) pose[3] += 2
      return pose
    }
    const get = clock.wheels(direction, 0)
    const baseline = get(0, turn(0))
    for (const lap of [-35, -1, 0, 1, 2, 3, 5, 60, 793]) {
      const time = clock.period * lap
      const [distance, yaw] = get(time, turn(time))
      close(distance - baseline[0], length * lap, 1e-7)
      close(yaw - baseline[1], -direction * tau * lap, 1e-8)
    }
    for (const [role, x] of [
      ['service', 1.39 - 0.222 - 0.113],
      ['cargo', 1.39 - 0.298 - 0.052],
    ]) {
      assignVehicle(turn, role, get)
      const { wheel, axles } = frames[role]
      const trackLength = (axles.at(-1) - axles[0]) * 2 + wheel * tau
      const sample = (time) => {
        const p = turn(time),
          value = new Float32Array(4)
        phases(turn, time, p, value, 0)
        return { p, value }
      }
      const start = sample(-0.017)
      let earlier = start
      for (let time = 0.003; time <= clock.period + 0.03; time += 0.02) {
        const current = sample(time)
        const [x0, , z0, yaw0] = earlier.p,
          [x1, , z1, yaw1] = current.p
        const delta = wrap((yaw1 - yaw0) * Math.PI * 0.5)
        // Chord converted back to arc distance is exact on each straight
        // and each circular bend. A 20 ms crossing can straddle a join.
        const distance = Math.hypot(x1 - x0, z1 - z0) * (delta ? delta / (2 * Math.sin(delta / 2)) : 1)
        for (const j of [0, 1]) {
          const target = distance + (j === 0 ? 1 : -1) * delta * x
          const angular = wrap(current.value[j] - earlier.value[j]) * wheel
          const linear = wrap(current.value[j + 2] - earlier.value[j + 2], trackLength)
          worst = Math.max(worst, Math.abs(angular - target), Math.abs(linear - target))
          measurements += 2
        }
        earlier = current
      }
      assert.deepEqual(
        sample(-0.017),
        start,
        'a reverse seek must reproduce the drive phases bit-for-bit',
      )
    }
  }
  t.diagnostic(
    measurements + ' wheel/angular and tread/linear increments, maximum discrepancy ' + worst + ' m',
  )
  assert.ok(worst < 5e-6)
})

test('a signed constant-speed circuit keeps the correct inside tread through negative and positive wrap', () => {
  const radius = 20,
    length = tau * radius,
    speed = 6.432
  const r = frames.carrier.wheel,
    x = frames.carrier.half - 0.298 - 0.052
  for (const direction of [-1, 1]) {
    const track = (t) => {
      const arc = (((direction * speed * t) % length) + length) % length
      const angle = arc / radius
      return [
        radius * Math.cos(angle),
        0,
        radius * Math.sin(angle),
        (direction < 0 ? 2 : 0) - (angle * 2) / Math.PI,
      ]
    }
    assignVehicle(track, 'carrier', (t) => t * speed, direction * length, 'frost')
    for (const laps of [-104, -3, -2.999999, -0.001, 0, 0.333, 0.99999, 1, 1.0001, 38, 171]) {
      const t = (laps * length) / speed
      const data = new Float32Array(4)
      phases(track, t, track(t), data, 0)
      for (const j of [0, 1]) {
        const expected = (tau * laps * (radius + (j === 0 ? -1 : 1) * direction * x)) / r
        close(wrap(expected - data[j]), 0, 5e-6)
      }
    }
  }
})

test('a parked instance in a moving batch cannot inherit an active neighbour after compaction', () => {
  const scene = new Scene(new NullEngine())
  const engine = scene.getEngine()
  const root = new TransformNode('motorpool', scene)
  const eye = new FreeCamera('observer', new Vector3(0, 1, 0), scene)
  try {
    const track = (t) => [t, 0, 0, 0],
      park = () => [25, 0, 0, 0]
    assignVehicle(track, 'cargo', (t) => t)
    assert.equal(assignedRole(track), 'cargo')
    assert.equal(assignedRole(park), undefined)
    const yard = new Yard(new Works())
    const body = (g) => g.box(0x333333, [0, 1, 0], [2, 2, 5])
    yard.motion('mixed lot', body, track, park)
    yard.detail('mixed lot', body, 8)
    const standing = raiseAtOnce(yard, root, { material: null, apron: null, street: null })
    for (const x of [0, 25, 125, 0]) {
      eye.position.set(x, 1, 0)
      eye.getViewMatrix(true)
      standing.update(3)
      const far = scene.getMeshByName('mixed lot • launch facilities')
      const near = scene.getMeshByName('mixed lot • close • launch facilities')
      const parked = x === 25 ? near : far
      const active = x === 0 ? near : far
      const slot = x === 125 ? 4 : 0
      const zero = parked
        .getVertexBuffer('motorPhase')
        .getData()
        .slice(slot, slot + 4)
      assert.deepEqual(Array.from(zero), [0, 0, 0, 0])
      assert.ok(active.getVertexBuffer('motorPhase').getData()[0] > 0)
      const demand = parked
        .getVertexBuffer('motorDemand')
        .getData()
        .slice(slot, slot + 4)
      assert.deepEqual(Array.from(demand), [0, 0, 0, 0])
      assert.ok(active.getVertexBuffer('motorDemand').getData()[0] < 0)
    }
  } finally {
    root.dispose()
    scene.dispose()
    engine.dispose()
  }
})

test('stock selection cycles through every livery and payload within each repeated family', () => {
  for (const site of ['frost', 'range', 'copper']) {
    const fleetBook = Array.from({ length: 99 }, (_, i) => fleet(site, i))
    for (const role of new Set(fleetBook.map((v) => v.role))) {
      const same = fleetBook.filter((v) => v.role === role)
      assert.equal(new Set(same.slice(0, 11).map((v) => v.paint)).size, 11)
      assert.equal(new Set(same.slice(0, 3).map((v) => v.variant % 3)).size, 3)
      assert.equal(new Set(same.slice(0, 4).map((v) => v.variant % 4)).size, 4)
    }
    for (let i = fleetBook.length - 1; i >= 0; i--) assert.deepEqual(fleet(site, i), fleetBook[i])
  }
})

function driveAt(track, t) {
  const phase = new Float32Array(4),
    demand = new Float32Array(4)
  const p = track(t)
  const pose = [...p]
  writeDrive(track, t, p, phase, 0, demand)
  assert.deepEqual(p, pose)
  // The brake shares its channel with the number of the vehicle.
  const [brake, lot] = unpackBrake(demand[3])
  assert.ok(brake >= 0 && brake <= 1 && Number.isInteger(lot) && lot > 0)
  demand[3] = brake
  return { pose, phase, demand, lot }
}

test('vehicles of one batch keep a number of their own through time and brakes', () => {
  const clock = timetable({ x: 19, z: -18, width: 92, depth: 165, radius: 22, y: 0.08 }, 14)
  const numbers = Array.from({ length: 12 }, (_, i) => {
    const at = (i * clock.period) / 12
    const track = (t) => clock.at(t + at)
    assignVehicle(track, 'cargo', clock.wheels(1, at))
    const { lot } = driveAt(track, 0)
    for (let t = -3; t < clock.period; t += 1.7) assert.equal(driveAt(track, t).lot, lot)
    return lot
  })
  assert.ok(new Set(numbers).size > 7, numbers.join())
})

test('front and rear kingpins follow measured velocities in opposite lanes, through braking and seeks', (t) => {
  const road = { x: 19, z: -18, width: 92, depth: 165, radius: 22, y: 0.08 }
  const clock = timetable(road, 14)
  let checks = 0,
    worst = 0,
    gradient = 0
  for (const dir of [1, -1]) {
    const track = (t) => {
      const p = clock.at(dir * t)
      if (dir < 0) p[3] += 2
      return p
    }
    assignVehicle(track, 'crane', clock.wheels(dir, 0))
    const sample = driveAt(track, -0.31)
    let last = 0,
      bends = 0,
      unlit = 0,
      stopping = 0,
      warning = 0
    for (let j = 0; j * 0.05 < clock.period; j++) {
      const t = j * 0.05
      const {
        pose,
        demand: [half, k, flash, stop],
      } = driveAt(track, t)
      const angle = (pose[3] * Math.PI) / 2
      close(half, 1.48 - 0.222 - 0.113, 1e-7)
      if (j) gradient = Math.max(gradient, Math.abs(k - last) / 0.05)
      last = k
      assert.ok(Math.abs(k) <= 1 / road.radius + 1e-7 && -dir * k >= -1e-9)
      assert.ok(flash * dir <= 1e-9)
      const p = track(t - 0.02),
        f = track(t + 0.02)
      const before = Math.hypot(p[0] - pose[0], p[2] - pose[2])
      const after = Math.hypot(f[0] - pose[0], f[2] - pose[2])
      if (stop > 0.75) {
        assert.ok(after < before, 'brake light during measured acceleration')
        stopping++
      }
      if (Math.abs(k) < 1e-8 && Math.abs(flash) > 0.3) warning++
      if (Math.abs(k) < 1e-8 && !flash && !stop) unlit++
      if (Math.abs(k + dir / road.radius) > 1e-7) continue
      bends++
      for (const x of [-half, half])
        for (const z of frames.crane.axles) {
          // Transform the pivot centre through measured neighbouring world
          // poses. Its velocity tangent is independent of the GPU solution.
          const point = ([px, , pz, h]) => {
            const a = (h * Math.PI) / 2
            return [px + Math.cos(a) * x + Math.sin(a) * z, pz + Math.cos(a) * z - Math.sin(a) * x]
          }
          const a = point(p),
            b = point(f)
          const yaw = wrap(Math.atan2(b[0] - a[0], b[1] - a[1]) - angle)
          const swivel = Math.atan2(z * k, 1 - x * k)
          assert.ok(Math.abs(swivel) < steerLock)
          assert.ok(Math.sign(swivel) === -dir * Math.sign(z))
          worst = Math.max(worst, Math.abs(wrap(yaw - swivel)))
          checks++
        }
    }
    assert.ok(stopping > 15 && warning > 6 && unlit > 100 && bends > 100)
    assert.deepEqual(driveAt(track, -0.31), sample)
  }
  t.diagnostic(
    checks + ' kingpin velocity tangents, max error ' + worst + ' rad, max curvature ramp ' + gradient,
  )
  assert.ok(worst < 1e-6)
  assert.ok(gradient < 0.14)
})

test('cargo idlers follow the inner belt pitch independently of the larger end wheels', () => {
  const c = { x: 0, z: 0, width: 20, depth: 20, radius: 20, y: 0 }
  const clock = timetable(c, 6)
  const track = (t) => clock.at(t)
  assignVehicle(track, 'cargo', clock.wheels(1, 0))
  for (const laps of [-55.003, -1, 0, 0.9999, 1, 75.013]) {
    const now = laps * clock.period
    const first = driveAt(track, now)
    const next = driveAt(track, now + 0.041)
    assert.ok(first.demand[0] < 0 && !first.demand[3])
    for (const j of [0, 1]) {
      const s = j === 0 ? -1 : 1
      const expected = 6 * 0.041 * (1 + (s * (1.39 - 0.298 - 0.052)) / 20)
      const spun = wrap(s * (next.demand[j] - first.demand[j]))
      close(spun * 0.461, expected, 1e-6)
      close(wrap(next.phase[j] - first.phase[j]) * 0.604, expected, 1e-6)
      assert.ok(Math.abs(spun) > Math.abs(wrap(next.phase[j] - first.phase[j])))
    }
    assert.deepEqual(driveAt(track, now), first)
  }
})
