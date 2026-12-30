import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { place, residency } from '../src/sandbox/urban/placements.ts'
import { distantStreet } from '../src/sandbox/urban/distantView.ts'
import { fall } from '../src/sandbox/land/curve.ts'
import { adopt, look, seen } from '../src/sandbox/view/detail.ts'
import { survey as sunlight, tile } from '../src/sandbox/urban/daylight/plan.ts'
import { section } from '../src/sandbox/urban/galleries/section.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name))
        name += existsSync(new URL(name + '.ts', context.parentURL)) ? '.ts' : '/index.ts'
    }
    return next(name, context)
  },
})
const { Streets } = await import('../src/sandbox/urban/batches.ts')
const { districts } = await import('../src/sandbox/urban/horizon.ts')
const { capitalBoxes, radarSectors } = await import('../src/sandbox/urban/chart.ts')
const { crossings } = await import('../src/sandbox/urban/viaducts/spans.ts')
hooks.deregister()

function survey(t) {
  const engine = new NullEngine(), scene = new Scene(engine)
  const root = new TransformNode('capital', scene)
  scene.activeCamera = new FreeCamera('approach', Vector3.Zero(), scene)
  scene.activeCamera.maxZ = 52000
  const streets = new Streets(root, { material: new StandardMaterial('port', scene) })
  t.after(() => { scene.dispose(); engine.dispose() })
  return { root, streets, camera: scene.activeCamera }
}

test('whole districts agree with individual centre tests through chart rotation, height and zoom', t => {
  const { root, streets, camera } = survey(t)
  const plan = districts()
  for (let x = -50000; x < 50000; x += 1536)
    for (let z = -50000; z < 50000; z += 1536)
      plan.at(x, 120, z, 315, 525)
  let inside = 0, edge = 0, remote = 0
  for (let i = 0; i < 24; i++) {
    const angle = i * .8, x = 28000 * Math.cos(i), z = 31000 * Math.sin(i)
    const eye = { x, y: i * i * 27, z }
    root.rotation.y = angle
    root.position.set(-x * Math.cos(angle) - z * Math.sin(angle), -eye.y, x * Math.sin(angle) - z * Math.cos(angle))
    camera.rotation.set(i * .035, i * .4, -.13 * i)
    camera.fov = [.38, .88, 1.3][i % 3]
    assert(streets.begin(eye))
    assert(Math.hypot(streets.vessel.x - x, streets.vessel.y - eye.y, streets.vessel.z - z) < .01)
    const local = plan.around(streets.vessel, 1640)
    assert(local.length >= 9 && local.length <= 16)
    assert(local.every(zone => Math.max(Math.abs(zone.x - x), Math.abs(zone.z - z)) < 1640 + 769))
    for (const zone of plan.visible(eye, streets)) {
      if (!zone.whole) { edge++; continue }
      assert(zone.nearest > 1600)
      if (zone.nearest > 7300) remote++
      inside++
      for (const dx of [-769, 0, 769]) for (const dz of [-769, 0, 769]) {
        const u = zone.x + dx, v = zone.z + dz
        assert(Math.hypot(x - u, z - v) + 1e-7 >= zone.nearest)
        for (const h of [zone.low - 1, zone.high + 1]) assert(streets.visible(u, h, v, 0))
      }
    }
  }
  assert(inside > 1500 && edge > 500 && remote > 1200)
})

test('static city rows survive moving near drawings but never a cut, covered view or lens change', t => {
  const { root, streets, camera } = survey(t)
  const wall = streets.part('two streets', () => assert.fail('unexpected assembly'))
  const place = x => streets.stand(wall, x, 0, 4100, 1, 0)
  function view(x, ship, visible = false, covered = false) {
    root.position.x = -ship
    camera.position.x = x - ship
    assert(streets.begin(new Vector3(x, 0, 0), visible, covered))
  }
  function capture(x) {
    assert.equal(streets.reusing, false)
    assert(streets.beginDistant())
    place(x)
    streets.endDistant()
    place(-1)
    streets.end()
  }
  view(0, 0)
  capture(1)
  for (const x of [34, 82, 142]) {
    view(x, 90)
    assert(streets.reusing)
    assert.equal(streets.beginDistant(), false)
    assert.equal(wall.count, 16)
    assert.equal(wall.data[12], 1)
    place(x)
    assert.equal(wall.data[28], x)
    streets.end()
  }
  view(146, 105) // outer guard expires even though this step was only four metres
  capture(2)
  view(146, 300) // stationary free camera, moving bend origin
  capture(3)
  camera.fov *= .6
  view(146, 300)
  capture(4)
  camera.rotation.y = .11
  view(146, 300)
  capture(5)
  view(146, 300, true, true)
  assert.equal(streets.reusing, false)
  assert.equal(streets.beginDistant(), false)
  assert.equal(wall.count, 0)
  streets.end()
  view(8200, 8100)
  assert(streets.newView)
  capture(6)
  view(8209, 8109)
  assert.equal(wall.data[12], 6)
  assert.equal(wall.count, 16)
})

test('overflight extends renewal only above roofs and discards the long survey on braking', t => {
  const { root, streets, camera } = survey(t)
  const lens = seen()
  t.after(() => adopt(lens))
  let time = 0
  function view(x, clearance = 3000, dt = .04) {
    root.position.set(-x, -3000, 0)
    time += dt
    const work = streets.begin({ x, y: 3000, z: 0 }, true, false, time, clearance)
    if (!work) return 'hold'
    const full = streets.beginDistant()
    if (full) streets.endDistant()
    streets.end()
    return full ? 'full' : 'local'
  }
  assert.equal(view(0), 'full')
  assert.equal(view(150), 'full')
  assert.equal(view(212), 'hold')
  assert.equal(view(267), 'hold')
  assert.equal(view(275), 'local')
  assert.equal(view(349), 'hold')
  assert.equal(view(375), 'full')
  assert.equal(view(375), 'full', 'stopping replaces both surveys')
  assert.equal(view(542, 900), 'full')
  assert.equal(view(601, 900), 'local', 'the roof of a high ward protects a close pass')
  camera.rotation.y = .014
  assert.equal(view(608), 'full', 'motion guard trades pan for forward range')
  camera.fov *= .7
  assert.equal(view(615), 'full')
  camera.fov = .24
  look(camera.fov, 2160)
  assert.equal(view(629), 'full')
  assert.equal(view(704), 'local', 'a magnified view shortens the budget at the same height')
  assert.equal(view(736, 3000, .15), 'local', 'the time guard also scales with the lens')
})

test('a retained sector, ward or house rejects no projected corners across independent eye and ship motion', t => {
  const { root, streets, camera } = survey(t)
  camera.minZ = .16
  const sides = [-1, 1]
  const box = { x: 16, y: 0, z: -4, u: 90, v: 120, w: 66, fixtures: false }
  const plan = districts(), samples = []
  const counts = [0, 0, 0, 0]
  for (const r of [2100, 4200, 11200, 31500, 48200]) for (let i = 0; i < 196; i++) {
    const a = i * Math.PI / 98
    const x = Math.sin(a) * r, z = Math.cos(a) * r, y = fall(r) + 120 * Math.sin(5 * a)
    const m = new Float32Array(16)
    place(m, 0, x, y, z, Math.cos(i), Math.sin(i))
    samples.push({ x, y, z, m, zone: plan.at(x, y, z, 125, 125) })
  }
  for (const flight of [false, true]) for (const yaw of [.78, 2.16]) for (const fov of [.42, 1.1]) {
    root.rotation.y = yaw
    camera.rotation.set(0, 0, 0)
    camera.fov = fov
    if (flight) {
      root.position.set(100, 0, 0)
      camera.position.set(100, 0, 0)
      assert(streets.begin(Vector3.Zero(), false, true, 0))
      streets.end()
    }
    root.position.set(120, 0, 0)
    camera.position.set(120, 0, 0)
    assert(streets.begin(Vector3.Zero(), false, false, flight ? .04 : NaN, 3000))
    assert(streets.beginDistant())
    const visible = new Set(plan.visible(Vector3.Zero(), streets))
    const missing = []
    for (const { x, y, z, m, zone } of samples) {
      if (visible.has(zone) && zone.nearest <= distantStreet) continue
      const stage = !visible.has(zone) ? 0 :
        !zone.whole && !streets.visible(x, y, z, 184) ? 1 : !streets.accepts({ bounds: box }, m) ? 2 : 3
      counts[stage]++
      if (stage < 3) missing.push(m)
    }
    streets.endDistant()
    streets.end()
    for (const sign of sides) {
      const dx = sign * (flight ? 222 : 142)
      root.position.x = 120 - dx
      camera.position.x = root.position.x - dx
      camera.rotation.y = sign * (flight ? .011 : .021)
      const eye = { x: -dx * Math.cos(yaw), y: 0, z: -dx * Math.sin(yaw) }
      assert(streets.begin(eye, false, false, flight ? .12 + sign * .04 : NaN, 3000))
      assert(streets.reusing)
      const world = root.getWorldMatrix().m, view = camera.getTransformationMatrix().m
      for (const m of missing) {
        let outside = 63
        for (const a of sides) for (const b of sides) for (const d of sides) {
          const x = box.x + a * box.u, z = box.z + d * box.w
          const u = m[12] + m[0] * x + m[8] * z, v = m[14] + m[2] * x + m[10] * z
          const X = world[0] * u + world[8] * v + world[12]
          const Z = world[2] * u + world[10] * v + world[14]
          const Y = m[13] + b * box.v - fall(Math.hypot(X, Z))
          const p = k => view[k] * X + view[k + 4] * Y + view[k + 8] * Z + view[k + 12]
          const w = p(3)
          outside &= (p(0) < -w ? 1 : 0) | (p(0) > w ? 2 : 0) |
            (p(1) < -w ? 4 : 0) | (p(1) > w ? 8 : 0) |
            (p(2) < -w ? 16 : 0) | (p(2) > w ? 32 : 0)
        }
        assert(outside, 'all eight corners remain outside a common camera plane')
      }
      streets.end()
    }
  }
  assert(counts.every(count => count > 0), counts.join(','))
})

test('the two sides of a skew bridge stay resident together across turns, arrivals and loading', t => {
  const { root, streets, camera } = survey(t)
  const axes = Float32Array.of(0, 1, 0, -1, 0, 1, -.6, -.8)
  const spans = crossings(streets, [
    [0, 20, 8900, 0, 32, 9100, 9.8, 0],
    [32, 45, 8900, 32, 50, 9100, 9.8, 0],
  ], 'ice')
  const plan = districts()
  for (let i = 0; i < 2; i++) {
    spans.plan(i, axes)
    const k = i * 16
    plan.at(spans.full[k + 12], spans.full[k + 13], spans.full[k + 14], 164, 164).bridges.push(i)
  }
  const models = (level) => ['', ' A', ' B'].map(end =>
    streets.part('bridge 9.8/0/' + level + end, () => assert.fail('missing bridge')))
  const proxy = models(0), touches = proxy.map(p => t.mock.method(p.placements, 'set'))
  let ready = false
  t.mock.method(streets, 'request', p => ready || !p.key.endsWith(' joint'))
  const render = (z, yaw = 0) => {
    root.position.set(0, 0, -z)
    camera.rotation.y = yaw
    const eye = { x: 0, y: 0, z }
    assert(streets.begin(eye))
    spans.draw(eye, plan.visible(eye, streets))
    streets.end()
  }
  const count = level => models(level).map(p => p.count / 16)
  render(0)
  assert.deepEqual(count(0), [1, 1, 1])
  assert.deepEqual(proxy[1].data.subarray(0, 16), spans.full.subarray(16))
  assert.notDeepEqual(proxy[1].data.subarray(0, 16), proxy[2].data.subarray(0, 16))
  render(35)
  assert.deepEqual(touches.map(fn => fn.mock.callCount()), [1, 1, 1])
  render(35, Math.PI)
  assert.deepEqual(count(0), [0, 0, 0])
  render(-12000)
  assert.deepEqual(count(0), [0, 0, 0])
  render(8900)
  assert.deepEqual(count(0), [1, 1, 1])
  assert.deepEqual(count(2), [0, 0, 0])
  ready = true
  render(8920)
  assert.deepEqual(count(0), [0, 0, 0])
  assert.deepEqual(count(2), [1, 1, 1])
  render(0)
  assert.deepEqual(count(2), [0, 0, 0])
  assert.deepEqual(count(0), [1, 1, 1])
})

test('a rolling light well visits exactly the original wards and galleries in survey order', () => {
  const plan = districts()
  const city = { wards: [], galleries: [], houses: [], walks: [], basins: [] }
  for (let i = 0; i < 1536; i++) {
    const x = i % 3 ? i * 397 % 3100 - 1550 : i * 2861 % 50000 - 25000
    const z = i % 3 ? i * 1597 % 3100 - 1550 : i * 2741 % 50000 - 25000
    const a = [x, z, 100, 80, 120, 100, 1, 0, 0, 0, 0, 0]
    const b = [x + 260, ...a.slice(1)]
    const row = city.wards.length
    city.wards.push(a, b)
    city.galleries.push([row, row + 1])
    plan.at(x, 120, z, 100, 0).streets.push(row)
    plan.at(b[0], 120, z, 100, 0).streets.push(row + 1)
    plan.gallery(i, a, section(a, b))
  }
  for (const field of [tile(3, 0, 0), tile(3, 1200, 4000), tile(16, 700, -980), tile(72, 600, 20)]) {
    const project = index => {
      const rows = []
      for (const _ of sunlight(city, [], field, (...box) => rows.push(box), undefined, index))
        plan.around({ x: -22000, z: 32000 }, 1640)
      return rows
    }
    assert.deepEqual(project({local:plan.catchment,heights:new Float64Array(city.wards.length)}), project(undefined))
  }
})

test('flight radar preserves every address, crossing and cable in order across sectors and release', () => {
  const plan = districts(), cables = []
  const city = { wards: [], galleries: [], houses: [], walks: [], basins: [], quays: [] }
  for (let i = 0; i < 240; i++) {
    const x = i * 731 % 22000 - 11000, z = i * 1733 % 14000 - 7000
    const a = [x, z, 100, 80, 120, 100, 1, 0, 0, 0, 0, 0], b = [x + 260, ...a.slice(1)]
    city.wards.push(a, b)
    city.galleries.push([2 * i, 2 * i + 1])
    plan.at(x, 120, z, 100, 0).streets.push(2 * i)
    plan.at(x + 260, 120, z, 100, 0).streets.push(2 * i + 1)
    plan.gallery(i, a, section(a, b))
    const kind = i % 5
    city.walks.push([x, 96, z, x + 260, 112, z, 2.5, kind])
    if (kind === 4) cables.push(i)
    else plan.at(x + 130, 104, z, 20, 20)[kind === 3 ? 'lifts' : 'bridges'].push(i)
  }
  const rebuilt = { ...city }, survey = plan.radar(470, cables)
  let windows = 0
  const first = radarSectors(city, () => assert.fail('superseded index'))
  const release = radarSectors(city, area => { windows++; return survey(area) })
  first()
  const compare = (x, radius) => {
    const returns = chart => [...capitalBoxes(chart, false, { x, z: 115, radius }, 'radar')]
    assert.deepEqual(returns(city), returns(rebuilt))
  }
  compare(-3000, 2200)
  compare(-1750, 2200)
  assert.equal(windows, 1)
  compare(3300, 6300)
  assert.equal(windows, 2)
  release()
  compare(-8000, 940)
  assert.equal(windows, 2)
})

test('packed street changes keep callbacks in address order, including odd tails and cleared views', () => {
  for (const size of [0, 1, 2, 3, 4, 5, 11, 4097]) {
    const { seen, previous, finish } = residency(size)
    const old = new Uint8Array(size)
    for (let page = 0; page < 40; page++) {
      if (page % 7 === 0) { old.fill(0); previous.fill(0) }
      for (let i = 0; i < size; i++) seen[i] = page % 5 ? ((i + page) % 41 ? old[i] : i % 3) : (page + i) % 3
      const next = seen.slice(), expected = [], actual = []
      for (let i = 0; i < size; i++) if (old[i] && !next[i]) expected.push(-1 - i, old[i])
      for (let i = 0; i < size; i++) if (next[i] && next[i] !== old[i]) expected.push(i, next[i])
      finish((i, level) => actual.push(-1 - i, level), (i, level) => {
        assert.equal(previous[i], old[i])
        assert.equal(seen[i], next[i])
        actual.push(i, level)
      })
      assert.deepEqual(actual, expected)
      assert.deepEqual(previous, next)
      assert(!seen.some(Boolean))
      old.set(next)
    }
  }
})
