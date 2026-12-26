// node --test apps/web/scripts/vessel-checks.mjs
// CPU geometry and lighting only. No display, packaged assets or WASM needed.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Ray } from '@babylonjs/core/Culling/ray.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { resolveHull, defaultHull, pressureBody, profile } from '../src/sandbox/vessel/shape.ts'
import { skyProbe } from '../src/sandbox/vessel/irradiance.ts'
import { bakeVisibility } from '../src/sandbox/vessel/occlusion.ts'

// Resolve Vite extensionless imports for just this group of modules.
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { Shell, add, sub, mul, dot, cross } = await import('../src/sandbox/vessel/geometry.ts')
const { chassis } = await import('../src/sandbox/vessel/hull.ts')
const { moduleShell } = await import('../src/sandbox/vessel/pods.ts')
const { wing } = await import('../src/sandbox/vessel/foils.ts')
const { layout, exitPoint } = await import('../src/sandbox/thrusters/index.ts')
const { entryShield } = await import('../src/sandbox/heat/shield.ts')
hooks.deregister()

const near = (a, b, tolerance = 1e-6) => assert.ok(Math.abs(a - b) < tolerance, a + ' vs ' + b)
function extreme(high) {
  const section = high
    ? { height: 6.12, width: 8.4, center: 0.86, curvature: 3.43 }
    : { height: 1.93, width: 1.8, center: -0.66, curvature: 1.63 }
  return resolveHull({
    wingSweep: high ? 0 : 1,
    span: high ? 22 : 15,
    fairingWidth: high ? 1.25 : 0.8,
    crown: high ? 1.25 : 0.8,
    manifold: high,
    sections: [
      { x: 10, ...section },
      { x: -9, ...section },
    ],
  })
}
const shapes = [defaultHull, extreme(false), extreme(true)]

test('station edits round trip through JSON, malformed sections fall back, sockets stay fixed', () => {
  const bad = {
    sections: [null, { x: Infinity }, { x: 0 }, { x: 0.001 }],
    wingSweep: NaN,
    span: Infinity,
  }
  assert.deepEqual(resolveHull(bad), defaultHull)
  const datum = pressureBody(defaultHull)
  for (const shape of shapes) {
    const saved = JSON.stringify(shape)
    const fitted = resolveHull(JSON.parse(saved))
    assert.deepEqual(fitted, shape)
    const curve = profile(fitted.sections)
    for (const section of fitted.sections) assert.deepEqual(curve(section.x), section)
    for (const x of [-9.32, 9.045, 9.42, 11.883]) assert.deepEqual(pressureBody(fitted)(x), datum(x))
    assert.equal(JSON.stringify(shape), saved)
  }
  assert.notEqual(pressureBody(shapes[1])(0).height, pressureBody(shapes[2])(0).height)
})

test('wing roots stay inside their pressure sections even at combined size limits', () => {
  for (const shape of shapes) {
    const get = pressureBody(shape)
    for (const s of [1, -1])
      for (const side of [1, -1]) {
        const edge = wing(s, side, shape)
        for (let j = 0; j <= 100; j++) {
          const [x, y, z] = edge(j / 100, 0)
          const { width, height, center, curvature: n } = get(x)
          assert.ok(((2 * Math.abs(z)) / width) ** n + ((2 * Math.abs(y - center)) / height) ** n < 1)
        }
      }
  }
})

test('six signed RCS commands produce pure couples at the physical bell exits', () => {
  const jets = layout()
  assert.equal(jets.length, 16)
  for (const axis of [0, 1, 2])
    for (const sign of [1, -1]) {
      let force = [0, 0, 0],
        torque = [0, 0, 0]
      for (const port of jets.filter((j) => j.command[axis] === sign)) {
        const impulse = mul(port.direction, -1)
        force = add(force, impulse)
        const tip = exitPoint(port)
        near(Math.hypot(...cross(sub(tip, port.mount), impulse)), 0)
        torque = add(torque, cross(tip, impulse))
      }
      near(Math.hypot(...force), 0)
      assert.ok(torque[axis] * sign > 0)
      for (const i of [0, 1, 2]) if (i !== axis) near(torque[i], 0)
    }
})

function mesh(scene, name, g) {
  const count = g.pos.length / 3
  assert.equal(g.pos.length, g.norm.length)
  assert.ok(g.pos.every(Number.isFinite) && g.norm.every(Number.isFinite), name)
  assert.ok(
    g.idx.every((i) => Number.isInteger(i) && i >= 0 && i < count),
    name,
  )
  const m = new Mesh(name, scene)
  m.setVerticesData('position', new Float32Array(g.pos))
  m.setIndices(g.idx)
  m.computeWorldMatrix(true)
  return m
}

test('default, narrow and wide 24 m hulls and all mission fits leave the exhaust cones clear', (t) => {
  const engine = new NullEngine(),
    scene = new Scene(engine)
  scene.useRightHandedSystem = true
  t.after(() => {
    scene.dispose()
    engine.dispose()
  })
  const cap = mesh(scene, 'shield', entryShield())
  near(cap.getBoundingInfo().boundingBox.maximum.x, 12.66)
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
  for (const ray of rays) assert.equal(ray.intersectsMesh(cap, true).hit, false)
  for (const shape of shapes) {
    const base = new Shell(true)
    chassis(base, shape)
    const body = mesh(scene, 'chassis', base)
    const bounds = body.getBoundingInfo().boundingBox
    near(bounds.maximum.x - bounds.minimum.x, 24)
    near(bounds.maximum.z - bounds.minimum.z, shape.span, 1e-4)
    for (const ray of rays) assert.equal(ray.intersectsMesh(body, true).hit, false)
    const heights = []
    for (const pod of ['freight', 'survey', 'tanker']) {
      const g = new Shell(true)
      moduleShell(g, pod, shape)
      const insert = mesh(scene, pod, g)
      for (const ray of rays) assert.equal(ray.intersectsMesh(insert, true).hit, false)
      heights.push(insert.getBoundingInfo().boundingBox.maximum.y)
      insert.dispose()
    }
    assert.ok(
      heights[1] > heights[0] + 0.6 && heights[2] > heights[0] + 0.16,
      'distinct dorsal profiles',
    )
    body.dispose()
  }
  cap.dispose()
  assert.equal(scene.meshes.length, 0)
  t.diagnostic('16 nozzles × 5 rays × 3 hulls × 3 payloads, shield fitted')
})

test('an overhang occludes the receiver, bends its normal away and reflects its own colour', () => {
  const pos = [0, 0, 0, 0, 1, -7, 7, 1, -7, 7, 1, 7, 0, 1, 7]
  const normals = [0, 1, 0, ...Array(4).fill([0, -1, 0]).flat()]
  const tint = [1, 1, 1, 1, ...Array(4).fill([1, 0.05, 0.01, 1]).flat()]
  const open = bakeVisibility(pos, [], normals, tint, 30, 'srgb')
  assert.equal(tint[3], 1)
  assert.equal(open.transfer[0], 0)
  const affected = bakeVisibility(pos, [1, 2, 3, 1, 3, 4, 3, 2, 1, 4, 3, 1], normals, tint, 30, 'srgb')
  assert.ok(tint[3] < 0.93 && tint[3] > 0)
  near(Math.hypot(...affected.bent.slice(0, 3)), 1)
  assert.ok(affected.bent[0] < open.bent[0])
  assert.ok(affected.transfer[0] > 0.05 && affected.transfer[0] > affected.transfer[1] * 10)
})

test('sky irradiance changes on the night side and is reproducible after a horizon change', () => {
  const center = new Vector3(0, -1.054, 0)
  const sample = (sun, studio = false) => skyProbe(new Array(27), center, sun, studio)
  const day = sample(Vector3.Up()),
    night = sample(Vector3.Down())
  // Evaluate the same nine basis functions as the receiver at the nadir.
  const nadir = (data) =>
    dot(
      [
        data[0] - data[3] - data[18] - data[24],
        data[1] - data[4] - data[19] - data[25],
        data[2] - data[5] - data[20] - data[26],
      ],
      [0.2126, 0.7152, 0.0722],
    )
  assert.ok(day.every(Number.isFinite) && night.every(Number.isFinite))
  assert.ok(nadir(day) > nadir(night) && nadir(night) > 0)
  assert.notDeepEqual(day, sample(Vector3.Up(), true))
  assert.deepEqual(day, sample(Vector3.Up()))
})
