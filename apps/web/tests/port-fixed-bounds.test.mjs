import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { Frustum } from '@babylonjs/core/Maths/math.frustum.js'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'

const hooks = registerHooks({
  resolve(name, context, next) {
    // Exercise the single-camera WebGPU placement policy on NullEngine
    // without constructing the device or substituting any batch logic.
    if (name === '../light/pipeline' && context.parentURL?.endsWith('/port/raise.ts?flight'))
      return { shortCircuit: true, url: 'data:text/javascript,export const pipelineOf=()=>true' }
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
  load(url, context, next) {
    if (url.endsWith('/sandbox/port/layout.json'))
      return { format: 'module', shortCircuit: true, source: 'export default ' + readFileSync(new URL(url), 'utf8') }
    return next(url, context)
  },
})
const { Works, tile } = await import('../src/sandbox/port/kit.ts')
const { Yard, pitch } = await import('../src/sandbox/port/fabrication.ts')
const { trackFlight } = await import('../src/sandbox/renderer/motionDetail.ts')
const { Blocks } = await import('../src/sandbox/port/blocks.ts')
const { raiseAtOnce } = await import('../src/sandbox/port/raise.ts')
const { raiseAtOnce: raiseFlight } = await import('../src/sandbox/port/raise.ts?flight')
const { Fronts } = await import('../src/sandbox/port/fronts.ts')
const { instanceBounds } = await import('../src/sandbox/port/instanceBounds.ts')
const { installWorks, uploadWorks } = await import('../src/sandbox/port/upload.ts')
const { prepareWorks } = await import('../src/sandbox/port/prepared.ts')
const { skyline } = await import('../src/sandbox/port/projected.ts')
const { glaze } = await import('../src/sandbox/light/glass.ts')
const { bays } = await import('../src/sandbox/light/rooms.ts')
const { bazaar } = await import('../src/sandbox/urban/bazaars.ts')
const { finish } = await import('../src/sandbox/view/slices.ts')
const { installVisibility } = await import('../src/sandbox/visibility/index.ts')
const { chartBounds } = await import('../src/sandbox/visibility/charts.ts')
const { Shell } = await import('../src/sandbox/port/exterior/series.ts')
const { fall } = await import('../src/sandbox/land/curve.ts')
const { openWeb } = await import('../src/sandbox/light/web.ts')
const { fixedPlacements } = await import('../src/sandbox/optics/placements.ts')
hooks.deregister()

function setup(t) {
  const engine = new NullEngine(), scene = new Scene(engine), root = new TransformNode('yard', scene)
  const camera = new FreeCamera('eye', new Vector3(0, 2, 8), scene)
  scene.activeCamera = camera
  camera.getViewMatrix(true)
  camera.getProjectionMatrix(true)
  t.after(() => {
    scene.dispose()
    engine.dispose()
  })
  return { camera, root, scene }
}

// Use Babylon itself as the reference, including the transformed sphere
// consulted by the reflection and shadow passes and the camera frustum.
function verify(mesh, camera, rebase = true) {
  if (rebase) mesh.computeWorldMatrix(true)
  const planes = Frustum.GetPlanes(camera.getTransformationMatrix())
  const read = () => {
    const { boundingBox: b, boundingSphere: s } = mesh.getBoundingInfo()
    return [
      ...b.minimum.asArray(), ...b.maximum.asArray(),
      ...b.minimumWorld.asArray(), ...b.maximumWorld.asArray(),
      ...s.centerWorld.asArray(), s.radiusWorld, +mesh.isInFrustum(planes),
    ]
  }
  const actual = read()
  assert(actual.every(Number.isFinite), mesh.name)
  Mesh.prototype.thinInstanceRefreshBoundingInfo.call(mesh, false)
  assert.deepEqual(actual, read(), mesh.name)
}

function countWalks(mesh) {
  let walks = 0
  mesh.thinInstanceRefreshBoundingInfo = function (...args) {
    walks++
    return Mesh.prototype.thinInstanceRefreshBoundingInfo.apply(this, args)
  }
  return () => walks
}

const plain = { material: null, street: null, apron: null }
const body = g => g.box(0x777777, [1, 6, 3], [24, 19, 32])

test('the skyline keeps complete authored triangles on all four hall profiles in every climate', () => {
  const flat = [0, 0, 0, 1, 0, 0, 0, 1, 0]
  assert.equal(skyline(flat, [0, 1, 2], 0.1), undefined)
  for (const theme of ['alpine', 'ice', 'badlands']) for (let role = 0; role < 4; role++) {
    const g = new Works()
    bazaar(g, theme, role, false)
    const { position, indices } = finish(prepareWorks(g)).data
    const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity]
    position.forEach((v, i) => {
      low[i % 3] = Math.min(low[i % 3], v)
      high[i % 3] = Math.max(high[i % 3], v)
    })
    const radius = Math.hypot(...high.map((v, i) => v - low[i])) / 2
    const { place, index, source } = skyline(position, indices, radius / 11)
    assert.deepEqual(place, source)
    assert.ok(index.length > 0 && index.length < indices.length / 5)
    // No reordered winding, invented joins or interpolated facade codes.
    let cursor = 0
    for (let i = 0; i < indices.length; i += 3) {
      if (source[index[cursor]] === indices[i] && source[index[cursor + 1]] === indices[i + 1] &&
          source[index[cursor + 2]] === indices[i + 2]) cursor += 3
    }
    assert.equal(cursor, index.length)
    for (let turn = 0; turn < 16; turn++) {
      const x = Math.cos(turn * Math.PI / 8), z = Math.sin(turn * Math.PI / 8)
      const extent = rows => {
        let maximum = -Infinity
        for (const v of rows)
          maximum = Math.max(maximum, x * position[3 * v] + position[3 * v + 1] + z * position[3 * v + 2])
        return maximum
      }
      assert.ok(extent(indices) - extent(place) < radius * 0.15, [theme, role, turn].join(' '))
    }
  }
})

test('only the tagged stationary hall uses projected geometry, with its ordinary close model intact', t => {
  const { root, scene } = setup(t)
  const yard = new Yard(new Works()), make = g => bazaar(g, 'alpine', 2, false)
  const poses = Array.from({ length: 6 }, (_, i) => [i * 24, 0, 2400])
  yard.order('Ordinary', make, ...poses)
  yard.order('Tagged', make, ...poses)
  yard.motion('Moving', make, ...poses.map(p => () => p))
  yard.skyline.add('Tagged')
  yard.skyline.add('Moving')
  openWeb(scene).hide(root)
  raiseFlight(yard, root, plain)
  const levels = name => root.getChildMeshes().filter(m => m.name.startsWith(name))
    .map(m => m.getTotalIndices()).sort((a, b) => b - a)
  const full = levels('Ordinary'), projected = levels('Tagged')
  assert.equal(yard.skyline.size, 0)
  assert.deepEqual(levels('Moving'), full)
  assert.equal(projected[0], full[0])
  assert.equal(projected.length, 4)
  assert.ok(projected[1] < full[1] * 0.8 && projected[2] < full[2] * 0.8)
  const street = root.getChildMeshes().filter(m=>m.name.startsWith('Tagged'))
  const original = street.find(m=>!m.name.endsWith(' • far'))
  const rooms = new Set(glaze(original))
  assert.ok(rooms.size>20)
  for (const mesh of street) {
    // Reordering corners or retaining a single triangle can't change the
    // actual dimensions or the random lighting seed of a surviving bay.
    const faces = glaze(mesh)
    assert.ok(faces.length && faces.every(f=>rooms.has(f)))
    const uv = mesh.getVerticesData('uv'), panes = mesh.getVerticesData('pane')
    const panel = mesh.getVerticesData('portFace')
    assert.ok(panel.some((v,i)=>i%4===2 && v>=64))
    for (let j=0;j<uv.length;j+=2) {
      const u=uv[j], v=uv[j+1]
      if (u<0 || v<0 || !bays[Math.floor(4*u)+4*Math.floor(8*v)]) continue
      assert.ok(faces.some(f=>f.seed===panes[j*2+3]),mesh.name+' retained window corner '+j/2)
    }
  }
})

test('a fast pass keeps entering static rows, checks the real lens and never freezes traffic', t => {
  const { root, camera, scene } = setup(t)
  camera.position.setAll(0)
  camera.maxZ = 32000
  const yard = new Yard(new Works())
  const poses = Array.from({ length: 300 }, (_, i) => [i * 9 - 1350, 0, 1050])
  yard.order('Platforms', body, ...poses)
  yard.order('Taxi', body, ...Array.from({ length: 48 }, (_, i) => [i * 8, 0, 6]))
  yard.detail('Taxi', body, 50)
  yard.motion('Service', body, t => [t * 10, 0, 12])
  openWeb(scene).hide(root)
  const port = raiseFlight(yard, root, plain)
  const mesh = name => scene.meshes.find(m => m.name.startsWith(name))
  const rows = name => {
    const m = mesh(name)
    return m.isVisible ? Array.from({ length: m.thinInstanceCount }, (_, i) =>
      m._thinInstanceDataStorage.matrixData[i * 16 + 12]) : []
  }
  const view = (frame, move, pan = 0) => {
    root.position.x = -move
    camera.rotation.y = pan
    const planes = Frustum.GetPlanes(camera.getViewMatrix(true).multiply(camera.getProjectionMatrix(true)))
    port.update(frame * .04, true)
    const drawn = new Set(rows('Platforms'))
    for (const [x, y, z] of poses) {
      const p = new Vector3(x - move, y - fall(Math.hypot(x - move, z)), z)
      if (planes.every(plane => plane.dotCoordinate(p) > 0)) assert.ok(drawn.has(x), String(x))
    }
    assert.deepEqual(rows('Service'), [Math.fround(frame * .4)])
    const close = rows('Taxi • close')
    assert.deepEqual(close, Array.from({ length: 48 }, (_, i) => i * 8)
      .filter(x => (x - move)**2 + 36 < 50**2))
    return port.flyby.current
  }
  assert.equal(view(0, 0), undefined)
  const first = view(1, 20)
  assert(first)
  const visible = rows('Platforms')
  assert.equal(view(2, 40, .0001), first)
  assert.equal(view(3, 60, .0002), first)
  assert.deepEqual(rows('Platforms'), visible)
  assert.equal(view(4, 60), undefined, 'instant brake')
  const next = view(5, 80)
  camera.fov *= .25
  assert.notEqual(view(6, 100), next, 'zoom')
  assert(rows('Platforms').length < visible.length / 2)
  const turned = view(7, 120, -.44)
  assert(turned)
  assert.notEqual(view(8, 140), turned, 'pan')
  scene.activeCameras = [camera]
  assert.equal(view(9, 160), undefined)
  assert.equal(rows('Platforms').length, poses.length)
  scene.activeCameras = null
  const again = view(10, 180)
  assert(again)
  scene.getEngine().onContextRestoredObservable.notifyObservers(scene.getEngine())
  assert.notEqual(view(11, 200), again, 'device restoration')
})

test('flyby keeps ordinary models through repeated zoom and only builds the close yard after braking', t => {
  const { root, camera, scene } = setup(t)
  openWeb(scene).hide(root)
  const yard = new Yard(new Works())
  let built = 0
  yard.order('Berths', body, ...Array.from({ length: 40 }, (_, i) => [i * 23, 0, 40]))
  yard.detail('Berths', g => { built++; body(g) }, 100)
  const port = raiseFlight(yard, root, plain)
  const shown = () => scene.meshes.filter(m => m.name.startsWith('Berths') && m.isVisible && m.thinInstanceCount)
  let time = 1
  for (const speed of [535, 400, 250, 212, 194, 131, 94, 71]) {
    trackFlight(scene, time, [speed, 0, 0])
    camera.fov = time % 2 ? .22 : 1.4
    camera.getProjectionMatrix(true)
    port.update(time++, true)
    assert.equal(built, 0)
    assert.ok(shown().length, 'the ordinary representation must stay visible')
  }
  trackFlight(scene, time, [53, 0, 0])
  port.update(time, true)
  assert.equal(built, 1)
  assert.ok(shown().some(m => m.name.includes(' • close')))
  trackFlight(scene, time + 1, [160, 0, 0])
  port.update(time + 1, true)
  assert.ok(shown().every(m => !m.name.includes(' • close')))
  port.update(time + 1, false)
  assert.ok(shown().some(m => m.name.includes(' • close')), 'uncropped survey stays independent')
  assert.equal(built, 1, 'resident geometry survives the next approach')
})

test('shared cells reject only placements already excluded by the full curved frustum', () => {
  const blocks = new Blocks()
  const batches = [8, 26, 52].map((range, n) => {
    const source = new Float32Array(16 * 640)
    for (let i = 0; i < 640; i++) {
      const x = 512 * ((13 * i) % 25 - 12) + ((i % 3) - 1) * 256
      const z = 512 * ((19 * i) % 33 - 16) + (i % 2 ? 256 : -256)
      pitch([x, i % 71, z, .167 * i, .4 + (i % 7), 2, .57, .1, -.06], source, 16 * i)
    }
    const guard = [64, 322, 110][n]
    return { range, guard, source, ...blocks.register(source, range, guard) }
  })
  let skipped = 0, kept = 0
  for (let j = 0; j < 60; j++) {
    const turn = j * .412
    const root = Matrix.RotationYawPitchRoll(turn, .03, -.1)
    root.multiplyToRef(Matrix.Scaling(j % 2 ? 1 : -1, .7, 1.3), root)
    root.setTranslationFromFloats(j * 31 - 940, 12, j * 17 - 500)
    const m = root.m
    const unit = Math.max(...[0, 4, 8].map(i => Math.hypot(m[i], m[i+1], m[i+2])))
    const eye = new Vector3(j % 2 ? 0 : -1400, 87, j * 62 - 1300)
    const view = Matrix.LookAtLH(eye, eye.add(new Vector3(Math.sin(turn), -.06, Math.cos(turn))), Vector3.Up())
    const lens = Matrix.PerspectiveFovLH([.07, .8, 1.3][j % 3], 16 / 9, .1, 26000)
    const planes = Frustum.GetPlanes(view.multiply(lens))
    const bend = j % 3 ? 1 / 389000 : 0
    blocks.select(m, eye, planes, unit, bend)
    for (const { source, cells, range, guard } of batches) {
      for (let i = 0; i < cells.length; i++) {
        if (cells[i].visible) { kept++; continue }
        skipped++
        const k = 16 * i, axis = d => Math.hypot(source[d+k], source[d+k+1], source[d+k+2])
        const radius = range * unit * Math.max(axis(0), axis(4), axis(8))
        const p = Vector3.TransformCoordinates(Vector3.FromArray(source, k + 12), root)
        assert.ok(p.length() > 160)
        assert.ok(Vector3.Distance(p, eye) > Math.max(160, guard))
        const r = Math.hypot(p.x, p.z)
        p.y -= bend * r ** 2
        assert.ok(planes.some(plane => plane.dotCoordinate(p) <
          -(radius + 8 + bend * radius * (2 * r + radius))))
      }
    }
  }
  assert.ok(skipped > kept && kept > 1000)
})

test('a transferred city block retains deck, lamps and long rails across rapid zoom and probe turns', t => {
  const { root, camera, scene } = setup(t)
  const build = () => {
    const g = new Works()
    g.box(0x333333, [90, 0, 0], [540, 1, 30])
    for (let i = 0; i < 240; i++)
      g.fitting([0x555555, .6, .8], [i, .5, 4], [i, 1.5, 4], .08)
    g.fitting([0x555555, .6, .8], [0, 1.5, 4], [220, 1.5, 4], .06)
    g.fitting([0xffffaa, .086, 70], [8, 1.6, 4], [8, 1.7, 4], .08)
    g.lamp([8, 1.8, 4])
    return g
  }
  const live = build(), original = live.g.idx.slice()
  const prepared = structuredClone(finish(prepareWorks(live, false, true)))
  assert.equal(live.fittings, undefined)
  assert.deepEqual(prepared, finish(prepareWorks(build())))
  const { indices } = prepared.data
  assert.equal(indices.length, original.length)
  const triangles = order => Array.from({ length: order.length / 3 }, (_, i) =>
    order.slice(3 * i, 3 * i + 3).join('/')).sort()
  assert.deepEqual(triangles(indices), triangles(original))
  const retained = [...original.slice(0, 36), ...original.slice(-72)]
  assert.deepEqual([...indices.slice(0, retained.length)], retained)
  assert.equal(prepared.lamps.length, 1)
  const mesh = installWorks(prepared, new StandardMaterial('street', scene), root, 'walk')
  mesh.thinInstanceSetBuffer('matrix', Float32Array.of(1,0,0,0,0,1,0,0,0,0,1,0,0,0,3000,1), 16, true)
  mesh.computeWorldMatrix(true)
  const visibility = installVisibility(scene, camera)
  const count = (fov, distance, grouped = false) => {
    camera.fov = fov
    camera.position.z = 3000 - distance
    scene.activeCameras = grouped ? [camera] : null
    scene.setTransformMatrix(camera.getViewMatrix(true), camera.getProjectionMatrix(true))
    scene.onBeforeDrawPhaseObservable.notifyObservers(scene)
    const drawn = mesh.subMeshes[0].indexCount
    scene.onAfterDrawPhaseObservable.notifyObservers(scene)
    assert.equal(mesh.subMeshes[0].indexCount, original.length)
    return drawn
  }
  assert.equal(count(.8, 3000), retained.length)
  assert.equal(count(.015, 3000), original.length)
  assert.equal(count(.8, 3000, true), original.length)
  assert.equal(count(.8, 70), original.length)
  assert.equal(count(.8, 3000), retained.length)
  visibility.dispose()
  assert.equal(count(.8, 3000), original.length)
})

test('turning and rebasing a port transforms just the two visible placement clusters', t => {
  const { root, camera, scene } = setup(t)
  const yard = new Yard(new Works())
  const poses = Array.from({ length: 180 }, (_, i) =>
    [i * 5, i % 7, 21 * (i % 13), i * .067, 1 + i * .007, .8, 1.6, .15, -.04])
  yard.order('Arcades', body, ...poses)
  yard.order('Surface • service lanes', body, ...poses)
  openWeb(scene).hide(root)
  const live = raiseAtOnce(yard, root, plain)
  const release = fixedPlacements(scene)
  live.update(0)
  const lots = root.getChildMeshes().filter(mesh => mesh.hasThinInstances)
  assert.equal(lots.length, 2)
  assert.ok(lots.every(mesh => mesh.layerMask !== 0))
  const walks = lots.map(countWalks)
  for (let i = 0; i < 20; i++) {
    root.rotation.set(.006 * i, .34 * i, -.01 * i)
    root.position.set(1520 - 73 * i, -80 + i, 10 * i)
    root.scaling.set(1.1, .8, 1.7)
    camera.rotation.y = i * .26
    camera.getViewMatrix(true)
    live.update(i)
    for (const m of lots) verify(m, camera)
  }
  assert.deepEqual(walks.map(read => read()), [0, 0])
  release()
})

test('only rigid flight stand-ins inherit the pilot crop, with local bounds and independent captures', t => {
  const { root, camera, scene } = setup(t)
  const yard = new Yard(new Works())
  const poses = Array.from({ length: 8 }, (_, i) => [i * 16, 0, 940])
  const columns = g => {
    for (let i = 0; i < 32; i++) g.box(0x777777, [i / 2, 4, 0], [.5, 8, 6])
  }
  yard.order('hall', columns, ...poses)
  yard.order('crew', g => g.articulated(-2.5, () => columns(g), .4), ...poses)
  yard.motion('crane', columns, ...poses.map(p => () => p))
  yard.order('Deck plates', columns, ...poses)
  const material = Object.assign(new StandardMaterial('flight', scene), { terminalSurface: true, series: {} })
  const apron = new StandardMaterial('inspection', scene)
  openWeb(scene).hide(root)
  const site = raiseFlight(yard, root, { ...plain, material, apron })
  site.update(0, true)
  const visible = name => root.getChildMeshes().find(m =>
    m.name.startsWith(name) && m.name.endsWith(' • far') && m.isVisible && m.thinInstanceCount)
  const hall = visible('hall')
  assert.ok(hall instanceof Shell)
  assert.equal(hall.onBeforeBindObservable.hasObservers(), false)
  const local = chartBounds.get(hall)
  assert.equal(local.geometry, hall.geometry)
  assert.ok(local.u < 12 && Math.abs(local.z) < 5)
  assert.equal(hall.thinInstanceCount, poses.length)
  for (const name of ['crew', 'crane', 'Deck plates']) {
    const other = visible(name)
    assert.ok(other && !(other instanceof Shell), name)
    assert.ok(!chartBounds.has(other))
    const base = root.getChildMeshes().find(m => m.name.startsWith(name) && !m.name.endsWith(' • far'))
    base.receiveShadows = true
    other.onBeforeBindObservable.notifyObservers(other)
    assert.equal(other.receiveShadows, true)
  }
  const air = { haze: [1, .9, .15, 0], overview: 0 }
  const renderer = installVisibility(scene, camera, { air })
  t.after(() => renderer.dispose())
  const evaluate = () => {
    scene.incrementRenderId()
    scene.setTransformMatrix(camera.getViewMatrix(true), camera.getProjectionMatrix(true))
    scene.getEngine().currentRenderPassId = camera.renderPassId
    scene._evaluateActiveMeshes()
    return scene.getActiveMeshes().contains(hall)
  }
  assert.equal(evaluate(), false)
  assert.ok(scene.getActiveMeshCandidates().data.includes(hall))
  scene.metadata = { portCapture: true }
  assert.equal(evaluate(), true)
  scene.metadata = {}
  air.overview = 1
  assert.equal(evaluate(), true)
  air.overview = 0
  root.position.z = -720
  assert.equal(evaluate(), true)
  assert.equal(hall.thinInstanceCount, poses.length)
})

test('the terminal crops only rigid views and accounts for planet drop and banked corners', t => {
  const { root, camera, scene } = setup(t)
  const yard = new Yard(new Works())
  const z = 81000, y = fall(z)
  yard.order('tower', body, [0, y, z, .28, 3, 1.2, .82, -.1, .3])
  yard.motion('crane', body, () => [0, 0, -2000])
  yard.order('crew', g => g.articulated(-2.5, () => body(g), .4), [0, 0, -2500])
  const material = new StandardMaterial('metal', scene)
  material.terminalSurface = true
  openWeb(scene).hide(root)
  const site = raiseAtOnce(yard, root, { ...plain, material })
  const renderer = installVisibility(scene, camera)
  t.after(() => renderer.dispose())
  camera.position.setAll(0)
  camera.maxZ = 96000
  camera.fov = .001
  const mounts = root.getChildMeshes().filter(m => m.hasThinInstances)
  const tower = mounts.find(m => m.name.startsWith('tower'))
  assert.equal(mounts.length, 3)
  const visited = new Set()
  for (const m of mounts) {
    const ready = m.isReady.bind(m)
    m.isReady = (...args) => { visited.add(m); return ready(...args) }
  }
  const view = () => {
    scene.incrementRenderId()
    scene.setTransformMatrix(camera.getViewMatrix(true), camera.getProjectionMatrix(true))
    site.update(0)
    scene.getEngine().currentRenderPassId = camera.renderPassId
    visited.clear()
    scene._evaluateActiveMeshes()
    for (const m of mounts) {
      if (m !== tower) assert.ok(visited.has(m), m.name)
      assert.ok(scene.getActiveMeshCandidates().data.includes(m), 'complete independent view')
    }
    return visited.has(tower)
  }
  assert.ok(view(), 'the bent tower is centred despite a high unbent origin')
  let visible = 0, rejected = 0
  for (let i = -300; i <= 300; i += 3) {
    root.position.x = i
    const kept = view()
    // Check the actual shader positions independently of the box test.
    const row = Matrix.FromArray(tower._thinInstanceDataStorage.matrixData)
    const vertices = tower.getVerticesData('position')
    for (let v = 0; v < vertices.length; v += 3) {
      const p = Vector3.TransformCoordinates(Vector3.FromArray(vertices, v), row)
      p.x += i
      p.y -= fall(Math.hypot(p.x, p.z))
      if (scene.frustumPlanes.every(plane => plane.dotCoordinate(p) > 0)) {
        visible++
        assert.ok(kept)
      }
    }
    if (!kept) rejected++
  }
  assert.ok(visible > 100 && rejected > 40, JSON.stringify({ visible, rejected }))
})

test('a shorter unchanged prefix, a new pose and a restored buffer get the exact local bounds', t => {
  const { root, camera, scene } = setup(t)
  const yard = new Yard(new Works())
  yard.motion('train', body, time => [100 + time, 0, 0], () => [310, 0, 0])
  yard.detail('train', body, 15)
  const live = raiseAtOnce(yard, root, plain)
  const mesh = scene.meshes.find(m => m.name.startsWith('train'))
  const view = (x, time) => {
    camera.position.x = x
    camera.getViewMatrix(true)
    live.update(time)
    for (const part of root.getChildMeshes()) if (part.isVisible && part.hasThinInstances) verify(part, camera)
  }
  view(0, 0)
  const walks = countWalks(mesh)
  view(310, 0)
  assert.equal(mesh.thinInstanceCount, 1)
  assert.equal(walks(), 1)
  view(310, 0)
  assert.equal(walks(), 1)
  view(0, 0)
  assert.equal(mesh.thinInstanceCount, 2)
  assert.equal(walks(), 2)
  view(0, 17)
  assert.equal(walks(), 3)
  mesh.getVertexBuffer('world0')._rebuild()
  view(0, 17)
  assert.equal(walks(), 4)
})

test('window fittings keep exact bounds through storage growth, disappearance and revisits', t => {
  const { root, camera, scene } = setup(t)
  const fronts = new Fronts()
  fronts.collect([0, 290].map((x, i) => ({
    id: tile.glazing, at: 0, normal: [0, 0, 1],
    p: [[x, 18, 0], [x + 18 + i * 147, 18, 0], [x + 18 + i * 147, 0, 0], [x, 0, 0]],
  })))
  const update = fronts.build(root, new StandardMaterial('frames', scene))
  const view = (x) => {
    camera.position.x = x
    camera.getViewMatrix(true)
    update()
    const visible = root.getChildMeshes().filter(m => m.isVisible && m.hasThinInstances)
    for (const mesh of visible) verify(mesh, camera)
    return visible
  }
  const first = view(5)
  assert(first.length > 0)
  const walks = first.map(countWalks)
  for (let i = 0; i < 10; i++) view(5)
  assert(walks.every(read => read() === 0))
  const count = first.reduce((n, m) => n + m.thinInstanceCount, 0)
  assert.equal(view(-200).length, 0)
  assert(view(300).reduce((n, m) => n + m.thinInstanceCount, 0) > count)
  const jamb = first.find(mesh => mesh.name.includes('jamb'))
  let writes = 0
  const upload = jamb.thinInstanceBufferUpdated.bind(jamb)
  jamb.thinInstanceBufferUpdated = kind => { writes++; upload(kind) }
  scene._rebuildGeometries()
  scene.getEngine().onContextRestoredObservable.notifyObservers(scene.getEngine())
  view(300)
  assert.equal(writes, 1)
  view(300)
  assert.equal(writes, 1)
  assert.equal(view(5).reduce((n, m) => n + m.thinInstanceCount, 0), count)
})

test('affine extrema match every transformed corner with shear, reflections and mixed prefixes', t => {
  const { root, camera } = setup(t)
  const piece = new Works()
  body(piece)
  const mesh = uploadWorks(piece, null, root, 'service')
  const data = new Float32Array(16 * 250)
  for (let i = 0; i < data.length; i += 16) data[i + 15] = 1
  mesh.thinInstanceSetBuffer('matrix', data, 16, false)
  const update = instanceBounds(mesh), walks = countWalks(mesh)
  for (let step = 0; step < 40; step++) {
    mesh.thinInstanceCount = 8 + (step * 79) % 242
    for (let i = 0; i < data.length; i += 16) {
      for (let k = 0; k < 15; k++) {
        if (k % 4 === 3) continue
        data[i + k] = Math.sin((step + i + 1) * (k + .56)) * (k >= 12 ? 4700 : 1.7)
      }
    }
    root.rotation.set(.003 * step, .24 * step, .008 * step)
    root.position.set(-170 * step, 0, 32)
    update(true)
    verify(mesh, camera)
  }
  assert.equal(walks(), 0)
  // The same prefix can return after the tier spent a survey at zero.
  const count = mesh.thinInstanceCount
  mesh.thinInstanceCount = 0
  root.position.x += 103
  mesh.computeWorldMatrix(true)
  mesh.thinInstanceCount = count
  update(false)
  verify(mesh, camera, false)
  // Future projective placements must go through Babylon's homogeneous division.
  data[3] = .001
  update(true)
  verify(mesh, camera)
  assert.equal(walks(), 1)
})
