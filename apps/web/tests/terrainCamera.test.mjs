import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (specifier.startsWith('@babylonjs/core/') && !specifier.endsWith('.js')) specifier += '.js'
      if (/^\.\.?\//.test(specifier) && !/[.](ts|json)$/.test(specifier)) specifier += '.ts'
    }
    return next(specifier, context)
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
const { avoidTerrain } = await import('../src/sandbox/view/terrainCamera.ts')
const { cityCamera } = await import('../src/sandbox/view/cityCamera.ts')
const { dolly, frameAbove, mapLens } = await import('../src/sandbox/view/dolly.ts')
const { RADIUS } = await import('../src/sandbox/simulation/schema.ts')
const { local } = await import('../src/sandbox/simulation/frames.ts')
hooks.deregister()
import { Vector3 as V, Quaternion as Q } from '@babylonjs/core/Maths/math.vector.js'

test('Framing preserves the checked camera position and the requested screen height', () => {
  const eye = new V(26, 1.5, -40)
  const v = { eye, nose: V.Forward(), roof: V.Up() }
  for (const fov of [0.48, 0.82, 1.2]) {
    for (const shift of [0, 0.048, 0.155]) {
      const framed = frameAbove(v, fov, shift)
      assert.deepEqual(framed.eye.asArray(), [26, 1.5, -40])
      assert.ok(Math.abs(V.Dot(framed.roof, framed.nose)) < 1e-8)
      const y = V.Dot(v.nose, framed.roof) / V.Dot(v.nose, framed.nose)
      assert.ok(Math.abs(y / (2 * Math.tan(fov / 2)) - shift) < 1e-8)
    }
  }
})

test('Orbiting the chase camera clears a ridge between the ship and an otherwise safe eye', () => {
  const range = 79
  const terrain = (x, z) => 24 * Math.exp(-(((Math.hypot(x, z) - 39) / 9) ** 2)) - 7
  for (let j = 0; j < 16; j++) {
    const a = (j * Math.PI) / 8
    const d = new V(Math.cos(a), 0, Math.sin(a))
    assert.ok(terrain(d.x * range, d.z * range) < -6)
    avoidTerrain(d, range, terrain)
    assert.ok(d.y > 0.4)
    assert.ok(Math.abs(d.length() - 1) < 1e-8)
    assert.ok(Math.abs(d.x * Math.sin(a) - d.z * Math.cos(a)) < 1e-8)
    for (let r = 5; r <= range; r += 0.25) {
      const clearance = r * d.y - terrain(r * d.x, r * d.z)
      assert.ok(clearance > 1, 'ridge leaves a clear sightline ' + clearance)
    }
  }
})

test('Ground clearance scales with near plane and preserves pilot framing at multiple zooms', () => {
  const heading = local([RADIUS + 12, 0, 0])
  const track = { alpha: 1.19, beta: 1.98, roll: 0.07, radius: 77, fov: 0.78 }
  for (const level of [1.72, 1.85, 2, 2.22, 2.7, 3]) {
    const ground = (x, z) => -12 + 0.27 * Math.hypot(x, z)
    const { view, range } = dolly(
      level,
      track,
      mapLens(),
      heading,
      Q.Identity(),
      12,
      12,
      V.Zero(),
      1.78,
      false,
      ground,
    )
    assert.ok(Math.abs(view.eye.length() - range) < 0.0001)
    assert.ok(view.nose.scale(range).add(view.eye).length() < 0.0001)
    assert.ok(view.eye.y > ground(view.eye.x, view.eye.z) + 2.5)
  }
})

test('A clean line of sight and unknown terrain leave the original bearing untouched', () => {
  const d = new V(0.5, 0.5, 0.75).normalize(),
    v = d.clone()
  avoidTerrain(d, 130, () => -6)
  assert.deepEqual(d, v)
  avoidTerrain(d, 130, () => NaN)
  assert.deepEqual(d, v)
})

test('the exterior sightline clears the Copper gallery lip without changing zoom or the pilot’s bearing', () => {
  const site = { base:180, central:[], districts:[], capital:{
    wards:[[-31857.666485,15639.836556,265,138,313,164,.90593,.42344,0,0,0,1]],
  }}
  const east = -31592.1293, south = 15673.288728
  const camera = cityCamera(), axis = local([RADIUS+306,0,0])
  const alpha = 200*Math.PI/180
  function aim(y, beta) {
    const arm = camera(site, east, south, y)
    return dolly(2,{alpha,beta,roll:0,fov:.75,radius:52},mapLens(),axis,Q.Identity(),y,y-295,
      V.Zero(),16/9,false,()=>295-y,undefined,undefined,arm)
  }
  for (const pitch of [1.34, .93]) {
    const lens = aim(306,pitch), {eye,nose} = lens.view
    assert.ok(Math.abs(eye.length()-52)<1e-6)
    assert.ok(Math.abs(Math.atan2(-eye.z,-eye.x)-(alpha-Math.PI))<1e-6)
    assert.ok(V.Dot(nose,eye.normalizeToNew())<-.99999)
    assert.ok(eye.y*6.7/Math.hypot(eye.x,eye.z)>7, 'line crosses the near face above the roof')
    assert.ok(Math.abs(aim(330,pitch).view.eye.y-52*Math.cos(pitch))<1e-5)
    assert.deepEqual(aim(306,pitch).view.eye.asArray(),eye.asArray())
  }
})

test('the arm respects elevated openings, short zoom, chart changes and a thin wall between terrain samples', () => {
  const camera = cityCamera()
  const site = box=>({base:0,central:[],districts:[],stationBoxes:[box]})
  const wall = site([28,0,.08,4,0,28,1,0])
  const clear = site([28,0,7,6,22,4,1,0])
  function read(plan, range=52, x=0) {
    const direction = new V(1,0,0)
    camera(plan,x,0,10)(direction,range)
    assert.ok(Math.abs(direction.length()-1)<1e-8)
    return direction.y
  }
  assert.equal(read(clear),0)
  assert.equal(read(wall,18),0)
  assert.ok(read(wall)>.5)
  assert.equal(read(wall,52,800),0)
  assert.ok(read(wall)>.5)
  assert.equal(read(clear),0)
})

test('a drag along a Copper façade returns continuously to the same safe sightline', () => {
  // A clean air start at 24.888468,34.310302, heading 335. The original
  // 52 m chase eye was inside the building while the hull had 24 m clear.
  const wall = [-31569.963495,15738.169789,26,18,313,26,.905926432,.423435118]
  const [x,z,,,,,c,s] = wall
  const site = {base:180,central:[],districts:[],stationBoxes:[wall]}
  const clear = cityCamera()(site,x-42*s,z-42*c,324)
  function drag(degrees) {
    const a = (65+degrees)*Math.PI/180
    const d = new V(Math.cos(a)*Math.sin(1.34),Math.cos(1.34),Math.sin(a)*Math.sin(1.34))
    clear(d,52)
    return Math.asin(d.y)
  }
  const initial = drag(0)
  assert.ok(24*Math.tan(initial)>15)
  let previous = initial
  for (let i=1; i<=1800; ++i) {
    const angle = drag(i*.1)
    assert.ok(Math.abs(angle-previous)<.025, 'no abrupt jump at either building corner')
    previous = angle
  }
  assert.ok(Math.abs(previous-(Math.PI/2-1.34))<1e-9)
  assert.equal(drag(0),initial)
})
