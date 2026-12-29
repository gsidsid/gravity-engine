import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { Vector3 as V, Quaternion as Q } from '@babylonjs/core/Maths/math.vector.js'
const hooks = registerHooks({
  resolve(id, c, next) {
    if (c.parentURL?.includes('/src/sandbox/')) {
      if (id.startsWith('@babylonjs/core/') && !id.endsWith('.js')) id += '.js'
      if (/^\.\.?\//.test(id) && !/\.(ts|js|json)$/.test(id)) id += '.ts'
    }
    return next(id, c)
  },
})
const { dolly, mapLens } = await import('../src/sandbox/view/dolly.ts')
const { orbitArc } = await import('../src/sandbox/view/orbitalZoom.ts')
hooks.deregister()

const frame = { up: [0,1,0], east: [1,0,0], north: [0,0,-1], project: ([a,b,c]) => [b,a,-c] }
function at(t, shift, chase, arc) {
  const ship = Q.RotationAxis(V.Right(), chase ? Math.PI + shift : 0)
  // Same automatic chase bearing as the flight view; in free orbit
  // drag past the bow instead while the ship stays upright.
  const back = new V(-1,.245,0).applyRotationQuaternion(ship).normalize()
  const alpha = chase ? Math.atan2(back.z, back.x) : shift
  const beta = chase ? Math.acos(back.y) : 1.34
  return dolly(t, { alpha, beta, radius: 52, roll: 0, fov: .75 }, mapLens(), frame, ship,
    1800, 1800, V.Zero(), 16/9, true, () => -1800, undefined, arc).view
}

for (const chase of [false, true]) test((chase ? 'rolling through inverted chase' : 'dragging past the bow') +
  ' cannot flip the pilot view during travel, hold or reversal', () => {
  for (const sign of [-1, 1]) for (const speed of [-1, 0, 1]) {
    const arc = orbitArc()
    let last
    for (let i = 0; i <= 120; i++) {
      const k = Math.min(i, 120 - i) - 29.5
      const view = at(1.44 + speed * k * .0018, sign * k * .001, chase, arc)
      if (last) {
        assert(V.Distance(view.nose, last.nose) < .025)
        assert(V.Distance(view.roof, last.roof) < .025)
        assert(V.Distance(view.eye, last.eye) < .85)
      }
      last = view
    }
  }
})

test('a direct map jump, re-entry or seat change starts on its own arc', () => {
  const arc = orbitArc()
  at(1.44, -.001, true, arc)
  at(1.44, .001, true, arc)
  for (const level of [3.46, 1.44, 2, 1.44, 1, 1.44, 3.45]) {
    const control = at(level, -.002, false)
    const view = at(level, -.002, false, arc)
    assert(V.Distance(view.nose, control.nose) < 1e-6)
    assert(V.Distance(view.roof, control.roof) < 1e-6)
    assert(V.Distance(view.eye, control.eye) < .001)
  }
})
