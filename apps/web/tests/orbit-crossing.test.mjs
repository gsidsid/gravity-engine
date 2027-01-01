import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { Quaternion as Q, Vector3 as V } from '@babylonjs/core/Maths/math.vector.js'
import { globe, goTo } from '../src/sandbox/simulation/body.ts'
import { local } from '../src/sandbox/simulation/frames.ts'
import { lenses, navigation } from '../src/sandbox/view/navigation.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|js|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { dolly, mapLens, planetLens, mapTilt } = await import('../src/sandbox/view/dolly.ts').finally(() => hooks.deregister())
goTo({ globe: true })
const radius = globe.radius_m
const track = { alpha: -Math.PI, beta: 0.045, radius: 52, fov: 0.75, roll: 0 }
// Above the launch longitude, looking down. Only the distance and roll
// can vary, so measure the length of the projected chord between two
// fixed points instead of tracking a changing patch of weather.
const chart = planetLens(Math.PI / 2, Math.PI / 2)
function photo(level, alt = 8900, aspect = 16 / 9, longitude = 0) {
  const r = radius + alt
  const horizon = local([r * Math.cos(longitude), r * Math.sin(longitude), 0])
  return dolly(level, track, chart, horizon, Q.Identity(), alt, alt, V.Zero(), aspect)
}
function chord({ view, center, fov }, shell) {
  const at = (radius + shell) / radius
  const right = V.Cross(view.nose, view.roof)
  const project = angle => {
    const p = center.add(new V(at * Math.sin(angle), at * Math.cos(angle), 0))
    const w = V.Dot(p, view.nose) * Math.tan(fov / 2)
    assert.ok(w > 0)
    return new V(V.Dot(p, right) / w, V.Dot(p, view.roof) / w, 0)
  }
  return V.Distance(project(-0.025), project(0.025))
}

test('height and its speed agree on both sides of closest orbit and the full map', () => {
  for (const aspect of [0.56, 1, 16 / 9]) for (const alt of [0, 8900, 125000, 500000]) {
    const near = lenses.nearOrbit
    const full = chart.radius * Math.max(1, 1.155 / aspect)
    assert.equal(photo(near, alt, aspect).range, Math.max(1.152 * radius, full * 0.23))
    assert.equal(photo(4, alt, aspect).range, full)
    for (const level of [near, 4]) {
      const h = dx => Math.log(photo(level + dx, alt, aspect).height)
      const step = 1e-7
      const left = (h(0) - h(-step)) / step
      const right = (h(step) - h(0)) / step
      assert.ok(Math.abs(right - left) < 0.001, JSON.stringify({ aspect, alt, level, left, right }))
    }
  }
})

test('launching the ship under a parked map does not change magnification', () => {
  for (const level of [lenses.nearOrbit, 3.76, 3.83, 3.9, 4, 4.42]) {
    const start = photo(level, 0)
    for (const alt of [9000, 100000, 152000, 1500000]) for (const longitude of [0, 1.5, 3, -1.5]) {
      const later = photo(level, alt, 16 / 9, longitude)
      assert.equal(start.range, later.range)
      // Babylon rotates via a float matrix. Bound its drift to a
      // thousandth of a pixel even at the nearest point on the globe.
      const drift = V.Distance(new V(...start.eciEye), new V(...later.eciEye)) * radius / 8
      const pixel = 2 * later.height * Math.tan(later.fov / 2) / 1080
      assert.ok(drift < pixel / 1000)
    }
  }
})

test('the same landmarks and cloud tops stay trackable on a rapid map zoom and reversal', () => {
  for (const hz of [10, 15, 30, 60, 120]) for (const reverse of [3.76, 3.87, 4]) {
    const route = navigation(3.68)
    let last = photo(route.level)
    for (const target of [4, 3]) {
      route.go(target)
      const sign = target === 4 ? 1 : -1
      for (let i = 0; i < hz * 2; i++) {
        const { level } = route.step(1 / hz)
        const next = photo(level)
        for (const shell of [0, 9000]) {
          const ratio = chord(last, shell) / chord(next, shell)
          assert.ok(Math.log(ratio) * sign >= -1e-9)
          // Less than 4× scale per tenth of a second, or 1.59× at 30 Hz.
          assert.ok(Math.abs(Math.log(ratio)) * hz < Math.log(4) * 10, JSON.stringify({ hz, reverse, shell, level, ratio }))
        }
        last = next
        if (target === 4 ? level >= reverse : level <= 3.68) break
      }
      assert.ok(target === 4 ? route.level >= reverse : route.level <= 3.68)
    }
  }
})

test('the default orbit lens pins the actual vessel through drag, approach and reversal', () => {
  for (const alt of [2, 8900, 125000, 2e6]) for (const lng of [0, 1.5, -2.8]) {
    const r = radius + alt
    const frame = local([r * Math.cos(lng), r * Math.sin(lng), 0])
    const exterior = { ...track, alpha: 2.2, beta: 1.34 }
    for (const beta of [.025, .59, mapTilt(alt), Math.PI - .025]) {
      for (const level of [3, 3.15, lenses.map, 3.54, 3.74, 4, 4.64, 3.86, 3.25, 3]) {
        const lens = { ...mapLens(2.2 + 1.5 * (level - 3)), beta }
        const { view, height, range, factor } = dolly(level, exterior, lens, frame, Q.Identity(),
          alt, alt, new V(730, -200, 901), .68)
        // The vessel lives at the local origin. Check the real optical
        // axis rather than the target typed into the navigation control.
        const pixelError = V.Cross(view.nose, view.eye).length() / view.eye.length() * 3000
        assert.ok(pixelError < .002 && V.Dot(view.nose, view.eye) < 0)
        assert.ok(height > 0)
        assert.ok(Math.abs(view.eye.length() / factor / range - 1) < 1e-6)
      }
    }
  }
})
