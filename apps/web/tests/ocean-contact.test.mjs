import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { tiles } from '../src/sandbox/illumination/tiles.ts'
import { fall } from '../src/sandbox/land/curve.ts'
import { globe } from '../src/sandbox/simulation/body.ts'
import { seaCover, submerged } from '../src/sandbox/visibility/seabed.ts'

function water(t) {
  const engine = new NullEngine()
  engine.getCaps().vertexArrayObject = true
  Object.defineProperty(engine, 'version', { value: 2 })
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const eye = new FreeCamera('ship', new Vector3(0, 8, 20), scene)
  engine.currentRenderPassId = eye.renderPassId
  const projection = Matrix.PerspectiveFovRH(.8, 16 / 9, .12, 50000)
  projection.addAtIndex(8, .001)
  const root = new TransformNode('land', scene)
  root.position.y = -60
  const patch = new Mesh('Contact surface', scene)
  patch.parent = root
  patch.isPickable = false
  patch.material = new StandardMaterial('Contact ecology', scene)
  patch.material.zOffsetUnits = -2
  // The AABB sees the raw survey, but the shader can raise this entire
  // grid to the live tile surface, including its moving rim.
  function raw(y, x = 0) {
    const p = new Float32Array([x-128,y,-128, x+128,y,-128, x-128,y,128, x+128,y,128])
    patch.setVerticesData('position', p, true)
    patch.setIndices(new Uint32Array([0, 1, 2, 2, 1, 3]))
    patch.computeWorldMatrix(true)
  }
  raw(-40)
  const material = { isReadyForSubMesh: () => true }
  const sheet = {
    name: 'Open water',
    getWorldMatrix: () => Matrix.Translation(0, -48, 0), material, getScene: () => scene,
    layerMask: eye.layerMask, isEnabled: () => true, isVisible: true, visibility: 1,
    getTotalIndices: () => 12, subMeshes: [{ indexCount: 12, effect: { isReady: () => true } }],
  }
  const long = new Uint8Array(4 * 128 ** 2).fill(128)
  const cover = seaCover(sheet, material, long, long.slice())
  const grid = step => ({
    east: Float64Array.from([-step, 0, step]), south: Float64Array.from([-step, 0, step]),
    vertices: new Float32Array(4 * 9),
  })
  const detail = grid(128)
  let scans = 0
  const ground = {
    root, level: 12, showing: mesh => mesh !== patch, laid: detail, reach: 800,
    showingDetail: (mesh, survey) => mesh === patch && survey === ground.laid,
    below() { scans++; return ground.reach },
  }
  cover.survey(grid(1200), 12, false)
  cover.survey(detail, 12, true)
  cover.bind(ground)
  const frame = { clearance: 48, offset: [0, 0], waves: [[0, 1, .9, 60, 1]] }
  function update() {
    scene.setTransformMatrix(eye.getViewMatrix(true), projection)
    patch.computeWorldMatrix(true)
    cover.update(frame, .54, .85, { x: 0, y: 0, z: 0 }, 0)
  }
  update()
  const pass = tiles(scene, eye)
  scene.getActiveMeshes().push(sheet)
  scene.getActiveMeshes().push(patch)
  const other = { parent: root }
  const ordinary = () => submerged(other, { boundingBox: patch.getBoundingInfo().boundingBox })
  function draw(manager = scene.renderingManager) {
    const sub = patch.subMeshes[0]
    const list = { camera: eye, renderingManager: manager }
    scene.onBeforeRenderingGroupObservable.notifyObservers(list, 1)
    const count = sub.indexCount
    scene.onAfterDrawPhaseObservable.notifyObservers(scene)
    assert.equal(sub.indexCount, 6)
    assert.equal(sub.indexStart, 0)
    return count
  }
  t.after(() => { cover.bind(); pass.dispose(); scene.dispose(); engine.dispose() })
  return { engine, scene, eye, sheet, patch, raw, ground, detail, cover, long, projection, update, pass, draw, ordinary,
    scans: () => scans }
}

test('the measured shoreline and contact patch share one camera check in either submission order', t => {
  const f = water(t)
  assert.equal(f.draw(), 0)
  assert.equal(f.ordinary(), true)
  assert.equal(f.scans(), 1)
  f.update()
  assert.equal(f.ordinary(), true)
  assert.equal(f.draw(), 0)
  assert.equal(f.scans(), 2)
  // Keep the complete layout for probes, trials, clipping and future passes.
  assert.equal(f.draw({}), 6)
  assert.equal(f.pass.draw(f.patch, 0, Vector3.Zero()), true)
  assert.equal(f.patch.subMeshes[0].indexCount, 6)
  f.scene.metadata = { portCapture: true }
  f.update()
  assert.equal(f.draw(), 6)
  f.scene.metadata = {}
  f.scene.clipPlane = {}
  f.update()
  assert.equal(f.draw(), 6)
  f.scene.clipPlane = null
  f.update()
  assert.equal(f.draw(), 0)
})

test('a stale moving patch, high knot or handoff keeps the landing geometry', t => {
  const f = water(t)
  assert.equal(f.draw(), 0)
  const next = { ...f.detail, vertices: f.detail.vertices.slice() }
  f.cover.survey(next, 12, true)
  f.update()
  assert.equal(f.draw(), 6)
  f.ground.laid = next
  assert.equal(f.draw(), 0)
  f.raw(3)
  assert.equal(f.draw(), 6)
  f.raw(-20, 680)
  assert.equal(f.draw(), 6)
  f.raw(-20)
  f.ground.reach = 131
  f.update()
  assert.equal(f.draw(), 6)
  f.ground.reach = 800
  next.vertices[4] = 2.02
  f.cover.survey(next, 12, true)
  f.update()
  assert.equal(f.draw(), 6)
  f.cover.survey(undefined, 12, true)
  f.update()
  assert.equal(f.draw(), 6)
  f.cover.survey(f.detail, 12, true)
  f.ground.laid = f.detail
  f.update()
  assert.equal(f.draw(), 0)
  f.cover.bind()
  assert.equal(f.draw(), 6)
})

test('the actual wave sheet encloses both proved squares within their bend allowance', async () => {
  const loader = registerHooks({
    resolve(name, context, next) {
      if (context.parentURL?.includes('/src/sandbox/')) {
        if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
        if (name.startsWith('.') && !/\.[a-z]+$/.test(name)) name += '.ts'
      }
      return next(name, context)
    },
  })
  const { sheet } = await import('../src/sandbox/ocean/surface.ts').finally(() => loader.deregister())
  const { rings, segments, inner, reach } = sheet
  const radii = Array.from({ length: rings }, (_, i) =>
    Math.fround(inner * Math.expm1(Math.log1p(reach / inner) * (i + 1) / rings)))
  for (const [half, drop] of [[256, .2], [800, 1.1]]) {
    // The closest edge of a ring is its chord midpoint. Allow a metre
    // beyond the farthest corner for rounding of positions.
    const edge = radii.find(r => r * Math.cos(Math.PI / segments) > Math.SQRT2 * half + 1)
    assert.ok(edge && fall(edge, globe.radius_m) < drop - .1)
  }
})

test('the closer sheet ring must enclose both the entire patch and the eye', t => {
  const f = water(t)
  f.long[2] = 81
  f.eye.position.y = 182
  f.update()
  assert.equal(f.draw(), 0)
  f.raw(-40, 127)
  assert.equal(f.draw(), 0)
  f.raw(-40, 128)
  assert.equal(f.draw(), 6)
  f.raw(-40)
  f.eye.position.x = -256
  f.update()
  assert.equal(f.draw(), 6)
})

test('a trough over 8.5 m can cover the contact ring without approving a single ordinary tile', t => {
  const f = water(t)
  f.long[2] = 73 // 8.70 m with the swell and both spectral allowances
  f.cover.reset()
  assert.equal(f.draw(), 6)
  f.update()
  assert.equal(f.ordinary(), false)
  assert.equal(f.draw(), 0)
  assert.equal(f.scans(), 1)
  f.raw(-40, 128)
  assert.equal(f.draw(), 6)
  f.raw(-40)
  f.eye.position.y = 200 // The projected margin fails even inside the ring.
  f.update()
  assert.equal(f.draw(), 6)
  f.eye.position.y = 8
  f.long[2] = 70 // over 9 m
  f.update()
  assert.equal(f.draw(), 6)
  f.long[2] = 73
  f.sheet.subMeshes[0].effect.isReady = () => false
  f.update()
  assert.equal(f.draw(), 6)
  f.sheet.subMeshes[0].effect.isReady = () => true
  f.update()
  assert.equal(f.draw(), 0)
  assert.equal(f.ordinary(), false)
  f.long[2] = 128
  f.update()
  assert.equal(f.ordinary(), true)
})

test('the extended trough requires every tilted near-plane corner to clear the crest', t => {
  const f = water(t)
  f.long[2] = 73
  f.long[6] = 255
  f.eye.rotation.set(.93, .61, -.48)
  f.eye.position.y = -16.01 // 31.99 m above mean water, include high bytes.
  f.update()
  assert.equal(f.draw(), 6)
  f.eye.position.y = -16
  f.update()
  assert.equal(f.draw(), 0)
  // The centre still clears the crest, but the near-plane corners may not.
  f.projection.copyFrom(Matrix.PerspectiveFovRH(2.04, 1, .97, 50000))
  f.projection.addAtIndex(8, .033)
  f.projection.addAtIndex(9, -.036)
  f.update()
  assert.equal(f.draw(), 6)
  f.eye.position.y = -13
  f.update()
  assert.equal(f.draw(), 0)
  assert.equal(f.ordinary(), false)
  // A custom shear or clip translation is not the temporal lens jitter.
  for (const i of [1, 4, 12, 13]) {
    f.projection.addAtIndex(i, .125)
    f.update()
    assert.equal(f.draw(), 6)
    f.projection.addAtIndex(i, -.125)
  }
  f.update()
  assert.equal(f.draw(), 0)
})

test('contact follows the higher live atlas and reserves depth for the negative polygon offset', t => {
  const f = water(t)
  f.long[2] = 81
  f.eye.position.y = 291
  f.update()
  // The ordinary tile is low enough in this view, but the rim can stand
  // just ten metres below the datum regardless of its own measured low.
  assert.equal(f.ordinary(), true)
  assert.equal(f.draw(), 6)
  f.eye.position.y = 8
  f.update()
  assert.equal(f.draw(), 0)
  f.patch.material.zOffsetUnits = -6
  assert.equal(f.draw(), 6)
  f.patch.material.zOffsetUnits = -2
  f.patch.material.zOffset = 1
  assert.equal(f.draw(), 6)
  f.patch.material.zOffset = 0
  f.patch.scaling.z = 2
  f.update()
  assert.equal(f.draw(), 6)
  f.patch.scaling.z = 1
  f.eye.position.y = -50
  f.update()
  assert.equal(f.draw(), 6)
})
