import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks, stripTypeScriptTypes } from 'node:module'
import test from 'node:test'
import { Vector3 as V, Quaternion as Q } from '@babylonjs/core/Maths/math.vector.js'
import { lenses, smooth, lerp } from '../src/sandbox/view/navigation.ts'
import { resolveHull, defaultHull } from '../src/sandbox/vessel/shape.ts'
import { landingGeometry } from '../src/sandbox/undercarriage/layout.ts'

// Use the actual flight geometry, including the TypeScript constructors.
const hooks = registerHooks({
  resolve(id, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (id.startsWith('@babylonjs/core/') && !id.endsWith('.js')) id += '.js'
      if (/^\.\.?\//.test(id) && !/\.(ts|js|json)$/.test(id)) id += '.ts'
    }
    return next(id, context)
  },
  load(url, context, next) {
    if (!url.includes('/src/sandbox/') || !/\.(ts|json)$/.test(url)) return next(url, context)
    const text = readFileSync(new URL(url), 'utf8')
    const source = url.endsWith('.json') ? 'export default ' + text : stripTypeScriptTypes(text, { mode: 'transform' })
    return { format: 'module', shortCircuit: true, source }
  },
})
const { dolly, mapLens } = await import('../src/sandbox/view/dolly.ts')
const { Shell } = await import('../src/sandbox/vessel/geometry.ts')
const { chassis } = await import('../src/sandbox/vessel/hull.ts')
const { moduleShell } = await import('../src/sandbox/vessel/pods.ts')
const { entryShield } = await import('../src/sandbox/heat/shield.ts')
hooks.deregister()

// Negative inside. The same convex bound must contain every triangle
// with a margin for the near plane, and exclude all the sampled eyes.
function margin(x, y, z) {
  return Math.max(
    Math.sqrt(x*x + y*y + z*z) - 14.2,
    y - .12*x - 5.7, y + .24*x - 6.3,
    -y - 4.4, Math.abs(z) + .6*x - 9,
  )
}

test('the complete pressure hull, wing tips, payloads, shield and landing feet fit the dolly clearance', () => {
  function check({ pos }) {
    assert(pos.length)
    let edge = -Infinity
    for (let i = 0; i < pos.length; i += 3)
      edge = Math.max(edge, margin(pos[i], pos[i+1], pos[i+2]))
    assert(edge < -.15, 'surface too near the lens envelope at ' + edge)
  }
  const wide = defaultHull.sections.map(s => ({ ...s, center: .86, width: 8.4, height: 6.12, curvature: 3.43 }))
  for (const shape of [defaultHull, ...[0,1].map(wingSweep => resolveHull({
    sections: wide, crown: 1.25, fairingWidth: 1.25, span: 22, wingSweep,
  }))]) {
    const body = new Shell(true)
    chassis(body, shape)
    check(body)
    for (const name of ['survey','tanker','freight']) {
      const pod = new Shell(true)
      moduleShell(pod, name, shape)
      check(pod)
    }
  }
  check(entryShield())
  for (const foot of landingGeometry.feet) assert(margin(...foot) < -.2)
})

const frame = { up: [0,1,0], east: [1,0,0], north: [0,0,-1] }
const chase = { alpha: Math.PI, beta: 1.34, radius: 52, roll: 0, fov: .75 }
const dive = { ...chase, beta: 2.1 }
function at(level, camera, pose = Q.Identity(), ground = () => -1800) {
  return dolly(level, camera, mapLens(), frame, pose, 1800, -ground(0, 0), V.Zero(), 16/9, true, ground)
}

test('dragging below the stern no longer puts the eye inside the Kestrel on the way back to the seat', () => {
  // Heading east, eye 1.496 used to sit at (-7.26, .05, -.02) in the cabin.
  assert(at(1.496, dive).view.eye.y > 4)
  for (const camera of [chase, dive]) {
    let last
    for (let i = 1225; i <= 1720; i++) {
      const level = i / 1000
      const { view: { nose, eye }, range } = at(level, camera)
      const aft = smooth(1.21, 1.4, level)
      const exit = new V(lerp(8.92, 3.1, aft), lerp(1.66, 6.98, smooth(1, 1.33, level)), lerp(-.12, -.05, aft))
      const travel = smooth(1.26, lenses.close, level)
      if (camera === chase || i === 1225 || i === 1720)
        assert.deepEqual(eye, V.Lerp(exit, nose.scale(-range), travel))
      // Eastbound and upright, the uncorrected view rotates only in pitch.
      const pitch = (camera.beta - Math.PI/2) * smooth(1.125, lenses.close, level)
      const axis = new V(Math.cos(pitch), Math.sin(pitch), 0)
      const chord = V.Lerp(exit, axis.scale(-range), travel)
      assert(Math.abs(V.Dot(eye.subtract(chord), axis)) < 1e-5)
      const target = chord.add(axis.scale(24))
      assert(V.Distance(nose, target.subtract(eye).normalize()) < 1e-5)
      if (last) assert(V.Distance(last, eye) < .17)
      last = eye
    }
  }
})

test('the exterior lens clears the solid craft through rolls, steep pitches and both zoom directions', () => {
  for (const [bank, pitch] of [[0,0], [Math.PI,0], [-1.14,.28], [2.45,1.21], [.68,-1.5]]) {
    const ship = Q.RotationAxis(new V(0,0,1), pitch).multiply(Q.RotationAxis(V.Right(), bank))
    const inverse = ship.conjugate()
    for (const [alpha, beta, radius] of [[Math.PI,2.1,52], [0,1.34,52], [1.5,.03,46], [4.73,3.1,130]]) {
      const camera = { ...chase, alpha, beta, radius }
      const poses = []
      for (let i = 0; i <= 99; i++) {
        const eye = at(1.225 + i * .005, camera, ship).view.eye
        const { x,y,z } = eye.applyRotationQuaternion(inverse)
        assert(margin(x,y,z) > -1e-5, JSON.stringify({ bank,pitch,alpha,beta,i,x,y,z }))
        poses.push(eye)
      }
      for (let i = 99; i >= 0; i--) assert.deepEqual(at(1.225 + i * .005, camera, ship).view.eye, poses[i])
    }
  }
})

test('in a low inverted pass the shifted eye still respects the ground under its new position', () => {
  const roll = Q.RotationAxis(V.Right(), Math.PI)
  const track = { ...chase, alpha: 2.28, beta: 1.08, radius: 60 }
  const slope = (x,z) => .2*x + .045*z - 5
  for (let i = 1225; i <= 1720; i++) {
    const { x,y,z } = at(i / 1000, track, roll, slope).view.eye
    assert(y >= slope(x,z) + .999)
    assert(margin(x,-y,-z) > -1e-5)
  }
})
