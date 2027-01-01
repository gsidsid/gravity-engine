// node --test --test-concurrency=1 apps/web/tests/undercarriage.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Ray } from '@babylonjs/core/Culling/ray.js'
import {
  landingGeometry,
  bellySupport,
  linkage,
  armLength,
  pin, wheels,
} from '../src/sandbox/undercarriage/layout.ts'

// Same extensionless modules served by Vite, scoped to this fixture.
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
  load(url, context, next) {
    if (url.includes('/src/sandbox/') && url.endsWith('.json'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default ' + readFileSync(new URL(url), 'utf8'),
      }
    return next(url, context)
  },
})
const { createUndercarriage } = await import('../src/sandbox/undercarriage/index.ts')
const { strip, takeFittings } = await import('../src/sandbox/vessel/fittings.ts')
const { setReveal } = await import('../src/sandbox/vessel/reveal.ts')
const { layout, exitPoint } = await import('../src/sandbox/thrusters/index.ts')
const { floods } = await import('../src/sandbox/undercarriage/fittings.ts')
const { Shell } = await import('../src/sandbox/vessel/geometry.ts')
const { chassis } = await import('../src/sandbox/vessel/hull.ts')
hooks.deregister()

const near = (x, y, tolerance = 1e-5) => assert.ok(Math.abs(x - y) < tolerance, x + ' vs ' + y)

test('locked dimensions, equal lift moments and two-stage door interlock', () => {
  assert.equal(bellySupport(0), 2.65)
  near(bellySupport(1), 4.1)
  assert.deepEqual(linkage(NaN), linkage(0))
  assert.deepEqual(linkage(-2), linkage(0))
  assert.deepEqual(linkage(3), linkage(1))
  const total = landingGeometry.motors.reduce((a, [x, y, z]) => {
    near(y, -2.65)
    return a.add(new Vector3(-z, 0, x))
  }, Vector3.Zero())
  near(total.length(), 0)
  for (let i = 0; i <= 400; i++) {
    const k = linkage(i / 400)
    near(Math.hypot(k.ankleX - pin.x, k.ankleY - pin.y), armLength)
    const length = Math.hypot(pin.trunnion - k.lugX, pin.y - k.lugY)
    // The piston must retain overlap even at full throw, without
    // bottoming against its opposite clevis in the folded position.
    assert.ok(length < 1.214 + 1.197 - 0.13 && length > 1.214 + 0.142)
    if (i <= 80) near(k.arm, 0)
    else near(k.door, linkage(1).door)
  }
})

function fixture(t, profile = wheels) {
  const engine = new NullEngine(),
    scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const root = new TransformNode('test ship', scene)
  const rig = createUndercarriage(scene, root, profile)
  const hard = scene.meshes.filter((m) => rig.part(m))
  const moving = hard.find((m) => m.name.endsWith('trucks'))
  const gas = scene.meshes.find((m) => m.name.endsWith('optics'))
  const deck = scene.meshes.find((m) => m.name.endsWith('wash'))
  function update(gear, options = {}) {
    rig.update(39, { gear, lights: false, lift: 0, distance: 20, ...options })
    for (const mesh of hard) mesh.computeWorldMatrix(true)
  }
  t.after(() => {
    rig.dispose()
    assert.equal(scene.meshes.length, 0)
    assert.equal(scene.materials.filter((m) => m.name.startsWith('Kestrel')).length, 0)
    assert.equal(root.isDisposed(), false)
    root.dispose()
    scene.dispose()
    engine.dispose()
  })
  return { rig, root, hard, moving, gas, deck, update }
}

test('actual articulated vertices keep level shoes, clear the RCS jets, reverse and restore', (t) => {
  const { hard, moving, update } = fixture(t)
  for (const m of hard) {
    const count = m.getTotalVertices()
    // The exterior uses panel seams and baked sky exposure in the colour
    // alpha channel. Directional bounce streams belong to the cabin.
    for (const [kind, width] of Object.entries({ position: 3, normal: 3, plate: 3, color: 4, uv: 2, uv2: 2 })) {
      const buffer = m.getVerticesData(kind)
      assert.equal(buffer.length, count * width)
      assert.ok(buffer.every(Number.isFinite), m.name + ' ' + kind)
    }
    for (const kind of ['bent', 'transfer']) assert.equal(m.isVerticesDataPresent(kind), false)
    assert.ok(m.getIndices().every((i) => i >= 0 && i < count))
  }
  const rays = layout().flatMap((port) => {
    const axis = Vector3.FromArray(port.direction)
    const start = Vector3.FromArray(exitPoint(port)).add(axis.scale(0.012))
    return [
      Vector3.Zero(),
      Vector3.Right(),
      Vector3.Left(),
      Vector3.Cross(axis, Vector3.Right()),
      Vector3.Cross(axis, Vector3.Left()),
    ].map((offset) => new Ray(start.add(offset.scale(0.164)), axis, 3.7))
  })
  let original
  for (let step = 0; step <= 40; step++) {
    const stroke = step / 40
    update(stroke)
    if (step === 19) original = moving.getVerticesData('position').slice()
    const low = Math.min(...hard.map((m) => m.getBoundingInfo().boundingBox.minimum.y))
    assert.ok(-low <= bellySupport(stroke) + 1e-5, 'no contact below support at ' + stroke)
    near(-low, bellySupport(stroke), 0.014)
    if (step % 5 === 0) {
      for (const ray of rays)
        for (const m of hard) assert.ok(!ray.intersectsMesh(m, true).hit, m.name + ' at ' + stroke)
    }
  }
  const pos = moving.getVerticesData('position')
  for (const [x, y, z] of landingGeometry.feet) {
    const points = []
    for (let i = 0; i < pos.length; i += 3) {
      if (
        Math.abs(pos[i + 1] - y) < 1e-5 &&
        Math.abs(pos[i] - x) < 0.7 &&
        Math.abs(pos[i + 2] - z) < 0.4
      )
        points.push([pos[i], pos[i + 2]])
    }
    assert.ok(points.length >= 24, 'four load-bearing corners per tread')
    for (const [axis, center] of [
      [0, x],
      [1, z],
    ]) {
      const values = points.map((v) => v[axis])
      near((Math.max(...values) + Math.min(...values)) * 0.5, center)
    }
  }
  update(0.1)
  update(0.475)
  assert.deepEqual(moving.getVerticesData('position'), original)
  t.diagnostic('41 swept configurations, 16 RCS exits × 5 rays at 9 positions, 4 level contact patches')
})

test('only physical parts pick, active lights clear their housings and detail returns on zoom', (t) => {
  const { root, rig, hard, gas, deck, update } = fixture(t)
  assert.deepEqual(hard.map(rig.part).sort(), ['gear', 'gear', 'lift', 'lights'])
  assert.equal(rig.part(null), undefined)
  assert.equal(gas.isPickable, false)
  assert.equal(deck.isPickable, false)
  assert.ok(!gas.isEnabled() && !deck.isEnabled())
  const pick = (ray) => rig.part(ray.intersectsMeshes(hard)[0]?.pickedMesh)
  const soles = landingGeometry.feet.map(
    ([x, y, z]) => new Ray(new Vector3(x, y - 0.48, z + 0.239), Vector3.Up(), 0.62),
  )
  update(0)
  assert.ok(soles.every((ray) => pick(ray) === undefined))
  const closed = hard.map((m) => m.subMeshes[0].indexCount)
  update(1, { ground: 4.1, lights: true })
  const high = hard.map((m) => m.subMeshes[0].indexCount)
  assert.ok(high.some((n, i) => n > closed[i] * 4))
  assert.ok(gas.isEnabled() && deck.isEnabled())
  assert.ok(soles.every((ray) => pick(ray) === 'gear'))
  for (const [x, y, z] of landingGeometry.motors) {
    assert.equal(pick(new Ray(new Vector3(x, y - 1, z), Vector3.Up(), 2)), 'lift')
  }
  for (const { lens, axis, radius } of floods) {
    const along = Vector3.FromArray(axis)
    const throughLens = new Ray(Vector3.FromArray(lens).add(along), along.negate(), 1.5)
    assert.equal(pick(throughLens), 'lights')
    const up = Vector3.Cross(along, Vector3.Forward()).normalize()
    const right = Vector3.Cross(along, up)
    for (const offset of [Vector3.Zero(), up, up.negate(), right, right.negate()]) {
      const origin = Vector3.FromArray(lens)
        .add(along.scale(0.091))
        .add(offset.scale(0.81 * radius))
      const ray = new Ray(origin, along, 4)
      for (const m of hard) assert.ok(!ray.intersectsMesh(m, true).hit, m.name + ' obstructs ' + lens)
    }
  }
  update(0.6, { lift: 0.25, distance: 200 })
  assert.ok(gas.isEnabled() && !deck.isEnabled())
  assert.ok(hard.every((m, i) => m.subMeshes[0].indexCount < high[i]))
  update(0, { lift: NaN, ground: NaN })
  assert.ok(soles.every((ray) => pick(ray) === undefined))
  assert.ok(!gas.isEnabled() && !deck.isEnabled())
  update(1, { distance: 900, lift: 1, lights: true, ground: 4.1 })
  assert.ok(hard.every((m) => !m.isEnabled()))
  assert.ok(!gas.isEnabled() && !deck.isEnabled())
  setReveal(root, 0)
  update(0.7, { lift: 1, lights: true, ground: 4.1 })
  assert.ok(!gas.isEnabled() && !deck.isEnabled())
  setReveal(root, 1)
  update(1, { lift: 1, ground: 4.1 })
  assert.deepEqual(
    hard.map((m) => m.subMeshes[0].indexCount),
    high,
  )
  assert.ok(hard.every((m) => m.isEnabled()))
  root.setEnabled(false)
  update(1, { lift: 1, ground: 4.1 })
  assert.ok(!gas.isEnabled() && !deck.isEnabled())
})

test('narrow and overdeep custom lofts preserve the axle and lift sockets', (t) => {
  const engine = new NullEngine(),
    scene = new Scene(engine)
  scene.useRightHandedSystem = true
  t.after(() => {
    scene.dispose()
    engine.dispose()
  })
  const section = (width, height, curvature, center) => ({
    sections: [-9, 10].map((x) => ({ x, width, height, curvature, center })),
    crown: width > 5 ? 1.25 : 0.8,
    fairingWidth: width > 5 ? 1.25 : 0.8,
  })
  const rays = []
  for (const [x, , z] of landingGeometry.feet) {
    const s = Math.sign(x)
    // Highest points swept by the stowed shoe and the shoulder of the main arm.
    for (const [u, h] of [
      [pin.x, 1.962],
      [pin.x + 0.415, 1.936],
      [linkage(0).ankleX, 1.991],
    ]) {
      rays.push(new Ray(new Vector3(x + s * u, -h, z), Vector3.Down(), 3))
    }
  }
  for (const [x, , z] of landingGeometry.motors) {
    for (const [dx, dz] of [
      [0, 0],
      [0.48, 0],
      [-0.48, 0],
      [0, 0.48],
      [0, -0.48],
    ]) {
      rays.push(new Ray(new Vector3(x + dx, -2.379, z + dz), Vector3.Down(), 3))
    }
  }
  for (const shape of [undefined, section(1.8, 1.93, 1.63, 0.86), section(8.4, 6.12, 3.43, -0.66)]) {
    const shell = new Shell(true)
    chassis(shell, shape)
    const mesh = new Mesh('pressure shell', scene)
    mesh.setVerticesData('position', new Float32Array(shell.pos))
    mesh.setIndices(shell.idx)
    mesh.computeWorldMatrix(true)
    for (const ray of rays)
      assert.equal(ray.intersectsMesh(mesh, true).hit, false, ray.origin.toString())
    mesh.dispose()
  }
})

for (const profile of [wheels, { axles: 2, radius: .13, pitch: .46, track: .24 }])
  test(`runway stroke raises the ${profile.axles}-axle cassettes and shadows while the studs rotate`, (t) => {
    checkRolling(t, profile)
  })

function checkRolling(t, profile) {
  const { moving, deck, update } = fixture(t, profile)
  const pose = (time, compression = .14, distance = 20) => update(1, {
    rollout: { speed_m_s: profile.radius * Math.PI, stroke_m: compression },
    rolloutTime_s: time, distance, ground: landingGeometry.deployed - compression,
  })
  update(1, { ground: landingGeometry.deployed })
  const original = moving.getVerticesData('position').slice()
  const normals = moving.getVerticesData('normal').slice()
  for (const compression of [.015, .14, .24, .14]) {
    pose(0, compression)
    const { ankleX, ankleY } = linkage(1, compression)
    near(Math.hypot(ankleX-pin.x, ankleY-pin.y), armLength)
    near(pin.toe - ankleY, landingGeometry.deployed - compression)
    near(moving.getBoundingInfo().boundingBox.minimum.y, compression - landingGeometry.deployed)
    const { fore, aft } = deck.material._vectors3
    near(fore.x, landingGeometry.feet[0][0] + ankleX)
    near(aft.x, landingGeometry.feet[2][0] - ankleX)
    near(fore.y, -landingGeometry.deployed + compression)
    near(aft.y, fore.y)
  }
  const still = moving.getVerticesData('position').slice()
  pose(.5)
  const turning = moving.getVerticesData('position').slice()
  const moved = new Set(), tires = new Set()
  const k = linkage(1, .14)
  for (let i = 0; i < still.length; i += 3) {
    if (Math.abs(still[i] - turning[i]) < 1e-5 && Math.abs(still[i+1] - turning[i+1]) < 1e-5) continue
    moved.add(i / 3)
    const x = still[i], y = still[i+1], z = still[i+2]
    const foot = landingGeometry.feet.find(([a,,b]) => a * x > 0 && b * z > 0)
    const level = foot[0] + Math.sign(foot[0]) * k.ankleX
    const axle = Math.round((x - level) / profile.pitch)
    const cx = level + axle * profile.pitch, cy = k.ankleY - pin.toe + profile.radius
    near(turning[i] - cx, y - cy)
    near(turning[i+1] - cy, cx - x)
    near(turning[i+2], z)
    tires.add([foot[0], foot[2], axle, Math.sign(z - foot[2])].join())
  }
  assert.equal(tires.size, 4 * profile.axles * 2)
  // Rotating a subset of any triangle would tear its edges open.
  const indices = moving.getIndices()
  for (let t = 0; t < indices.length; t += 3) {
    assert.equal(moved.has(indices[t]), moved.has(indices[t+1]))
    assert.equal(moved.has(indices[t]), moved.has(indices[t+2]))
  }
  pose(.5)
  assert.deepEqual(moving.getVerticesData('position'), turning)
  pose(.5, .14, 100)
  assert.deepEqual(moving.getVerticesData('position'), still)
  pose(.5)
  assert.deepEqual(moving.getVerticesData('position'), turning)
  pose(0)
  assert.deepEqual(moving.getVerticesData('position'), still)
  pose(.5)
  // Both strut and wheel rotation reset on this same update.
  update(1, { ground: landingGeometry.deployed })
  assert.deepEqual(moving.getVerticesData('position'), original)
  assert.ok(moving.getVerticesData('normal').every((v, i) => v === normals[i]))
  near(deck.material._vectors3.fore.x, landingGeometry.feet[0][0])
}


test('a snapped truck keeps exactly its own compressed corners, plate and pose through a reset', t => {
  const {root,moving,update} = fixture(t)
  update(1,{rollout:{stroke_m:.17,speed_m_s:8},rolloutTime_s:1})
  const full = Array.from(moving.getIndices())
  const count = moving.subMeshes[0].indexCount
  const node = new TransformNode('released',root.getScene())
  const owns = (x,y,z) => x<0 && z<0
  strip(root,p=>!owns(...p))
  takeFittings(root,node,owns)
  const mesh = node.getChildMeshes().find(m=>m.name.includes('trucks'))
  const socket = moving.getIndices()
  const original = full.filter((_,i) => {
    const t = i-i%3
    return socket[t+1] !== full[t+1] || socket[t+2] !== full[t+2]
  })
  const copy = mesh.getIndices()
  assert.equal(copy.length,full.length/4)
  assert.equal(original.length,copy.length)
  for (const kind of moving.getVerticesDataKinds()) {
    const before = moving.getVerticesData(kind), after = mesh.getVerticesData(kind)
    const stride = moving.getVertexBuffer(kind).getSize()
    for (let i=0; i<copy.length; i++) for (let j=0; j<stride; j++) {
      if (before[original[i]*stride+j] !== after[copy[i]*stride+j]) assert.fail(kind+' index '+i)
    }
  }
  const frozen = mesh.getVerticesData('position').slice()
  update(0)
  assert.deepEqual(mesh.getVerticesData('position'),frozen)
  update(1)
  strip(root,()=>true)
  assert.deepEqual(Array.from(moving.getIndices()),full)
  assert.equal(moving.subMeshes[0].indexCount,count)
  node.dispose()
})
