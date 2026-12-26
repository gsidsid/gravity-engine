// node --test --test-concurrency=1 apps/web/tests/kestrel-cockpit.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { defaultPlate, fitTrack, flightFootprint, plateScale } from '../src/sandbox/avionics/footprint.ts'
import { landingGeometry, linkage, pin, wheelLayout, wheels } from '../src/sandbox/undercarriage/layout.ts'
import { trajectory } from '../src/sandbox/maneuver/spline.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.[a-z]+$/i.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { Shell } = await import('../src/sandbox/vessel/geometry.ts')
const { truck } = await import('../src/sandbox/undercarriage/trucks.ts')
hooks.deregister()

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + ' vs ' + b)

test('a miniature range follows the actual velocity and allows independent plate optics', () => {
  const ship = [8, 94, -32]
  const hover = flightFootprint(ship, 56, [0, -3, 0], true)
  assert.deepEqual(hover.center, [8, 56, -32])
  assert.equal(hover.span, 90)
  const fast = flightFootprint(ship, 56, [120, -3, -90], true)
  near(fast.span, 900)
  near(Math.hypot(fast.center[0] - ship[0], fast.center[2] - ship[2]), .45 * fast.span)
  const other = { ...defaultPlate, leadSeconds: 1.5, rangeSeconds: 9, logicalHeight: 510 }
  const second = flightFootprint(ship, 56, [120, -3, -90], true, other)
  near(second.span, 1350)
  assert.deepEqual(second.center, [188, 56, -167])
  near(plateScale(1020, 0, other), 2)
  near(plateScale(1020, .5, other), 1.5)
  near(plateScale(1020, 1, other), 1)
  near(plateScale(1440, 0), 4)
  assert.deepEqual(flightFootprint(ship, 56, [0, -3, 0], true), hover)
})

test('miniature route range includes the far side of a closed circuit', () => {
  const point = (x, z) => ({ p: [x, 35, z], time: 0, v: [0, 0, 0] })
  const path = [
    point(100, 0),
    { ...point(100, 0), via: [point(0, 100), point(-100, 0), point(0, -100)] },
  ]
  const fit = fitTrack(trajectory(path).map(k => k.p), 10, 1.1)
  assert.deepEqual(fit.center, [0, 35, 0])
  near(fit.span, 110)
})

for (const spec of [wheels, { axles: 2, radius: .121, pitch: .526, track: .286 }]) {
  test(spec.axles + '-axle trucks have round, paired tires on the original contact plane', () => {
    const { centers, axleHeight, size } = wheelLayout(spec)
    const g = new Shell(true)
    truck(g, 'pad', false, spec)
    const coarse = g.pos.length
    truck(g, 'pad', true, spec)
    const hits = new Map()
    assert.equal(centers.length, spec.axles)
    for (let i = 0; i < g.pos.length; i += 3) {
      const x = g.pos[i], y = g.pos[i + 1], z = g.pos[i + 2]
      assert.ok(Number.isFinite(x + y + z))
      assert.ok(y >= -pin.toe - 1e-7)
      if (Math.abs(y + pin.toe) > 1e-7) continue
      assert.ok(i < coarse)
      near(linkage(1).ankleY + y, -landingGeometry.deployed)
      assert.ok(Math.abs(z) < landingGeometry.padHalf[1])
      const pitch = centers.find(c => Math.abs(x - c) < 1e-7)
      assert.notEqual(pitch, undefined)
      const key = pitch + '/' + Math.sign(z)
      if (!hits.has(key)) hits.set(key, [])
      hits.get(key).push(Math.abs(z))
    }
    assert.equal(hits.size, spec.axles * 2)
    for (const contact of hits.values()) {
      assert.ok(new Set(contact).size >= 4, 'both sides of each tread rib reach the plane')
      near((Math.min(...contact) + Math.max(...contact)) / 2, spec.track)
    }
    for (const cx of centers) {
      for (const side of [-1, 1]) {
        const ring = new Set()
        for (let i = 0; i < coarse; i += 3) {
          const z = g.pos[i + 2]
          if (Math.abs(z - side * (spec.track + size * .049)) > 1e-7) continue
          const x = g.pos[i] - cx, y = g.pos[i + 1] - axleHeight
          if (Math.abs(Math.hypot(x, y) - spec.radius) < 1e-7) ring.add(Math.atan2(y, x).toFixed(5))
        }
        assert.ok(ring.size >= 16, 'circular tire shoulder')
      }
    }
    assert.ok(g.norm.every(Number.isFinite))
    assert.ok(g.idx.every(id => id >= 0 && id < g.pos.length / 3))
  })
}
test('incompatible bogies cannot displace the rigid support or occupy the ram', () => {
  for (const patch of [{ axles: 4 }, { pitch: .34 }, { radius: .16 }, { track: .36 }, { track: NaN }])
    assert.throws(() => wheelLayout({ ...wheels, ...patch }), RangeError)
})
