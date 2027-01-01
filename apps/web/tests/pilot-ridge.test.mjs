import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks, stripTypeScriptTypes } from 'node:module'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import { pilotDepth } from '../src/sandbox/view/pilotDepth.ts'
import { smooth } from '../src/sandbox/view/navigation.ts'

test('The pilot restores close clipping before the screen expands or the camera swings out', () => {
  for (let i = 1; i <= 1000; i++) {
    const p = i / 1000
    assert.ok(pilotDepth(1, p) <= pilotDepth(1, p - .001) + 1e-12)
    assert.ok(pilotDepth(p, 0) >= pilotDepth(p - .001, 0) - 1e-12)
    if (p >= .24) assert.equal(pilotDepth(1, p), .035)
    // At the start of the outward turn (dolly level 1.125) the pilot
    // must have the original near plane, including on a reversal.
    const seat = 1 - smooth(1.04, 1.38, 1.125 + p)
    assert.equal(pilotDepth(seat, 0), .035)
  }
})

test('The near plane clears the entire pressure frame, console, windows and displays', async () => {
  // The cockpit uses TypeScript constructor properties. Load the actual
  // fabrication code without a bundler or a GPU.
  const hooks = registerHooks({
    resolve(name, context, next) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (context.parentURL?.includes('/src/sandbox/') && name.startsWith('.') && !/\.(ts|json)$/.test(name))
        name += '.ts'
      return next(name, context)
    },
    load(url, context, next) {
      if (!url.includes('/src/sandbox/') || !/\.(ts|json)$/.test(url)) return next(url, context)
      const code = readFileSync(new URL(url), 'utf8')
      const source = url.endsWith('.json') ? 'export default ' + code : stripTypeScriptTypes(code, { mode: 'transform' })
      return { format: 'module', source, shortCircuit: true }
    },
  })
  try {
    const { Bed, add, mul } = await import('../src/sandbox/cockpit/fabrication.ts')
    const { pressureFrame } = await import('../src/sandbox/cockpit/frame.ts')
    const { keyplate } = await import('../src/sandbox/cockpit/keyplate.ts')
    const { consoleDeck } = await import('../src/sandbox/cockpit/deck.ts')
    const { centerFace, secondaryFace } = await import('../src/sandbox/cockpit/face.ts')
    const bed = new Bed()
    pressureFrame(bed)
    consoleDeck(bed)
    keyplate(bed)
    const points = bed.g.pos
    points.push(...bed.panes.flat(2))
    for (const v of Object.values(centerFace)) points.push(...v.asArray())
    for (const side of [-1, 1]) {
      const face = secondaryFace(side)
      for (const [u, v] of face.silhouette.map(face.toPanel))
        points.push(...add(face.center, add(mul(face.across, u), mul(face.vertical, v))))
    }
    assert.ok(points.length > 0)
    const turn = .4 * .24
    let clearance = Infinity
    for (let i = 0; i < points.length; i += 3) {
      const x = points[i], y = points[i+1], z = points[i+2]
      // Cover every pose up to panel .24, even offscreen. Allow sixfold
      // horizontal stretch, all three vibration axes and display standoff.
      const head = .00032 * (1 + 3 * Math.hypot(6*x, y, z))
      const depth = -z * Math.cos(turn) - Math.max(0, y) * Math.sin(turn) - .11 * .24
      clearance = Math.min(clearance, depth - head - .001)
    }
    assert.ok(pilotDepth(1, 0) < clearance)
  } finally {
    hooks.deregister()
  }
})

function run(near) {
  const far = 52000
  const { m } = Matrix.PerspectiveFovRH(1.08, 16 / 9, near, far)
  const f = Math.fround
  let rejected = 0, worst = 0, oldSky = 0
  for (const range of [5000, 10000, 16000, 20000, 24000, 30000]) {
    let prior = 0
    for (let i = 0; i < 240; i++) {
      // Fly straight at a fixed world point. Project with the actual
      // forward depth matrix, including the viewport transform, then
      // reconstruct its eye depth as in the lighting and temporal passes.
      const step = 535 / 60
      const z = f(range - i * step)
      const clip = f(f(-z * m[10]) + m[14])
      const depth = f(.5 + .5 * f(clip / z))
      const d = f(near / f(1 - depth + depth * f(near / far)))
      worst = Math.max(worst, Math.abs(d / z - 1))
      // Historical eight-ULP sky cutoff, kept to compare the two lenses.
      if (depth >= f(.9999995)) oldSky++
      const previous = d + step
      if (i && Math.abs(prior - previous) >= 2 * (.025 + .018 * previous)) rejected++
      // The resolve target stores signed metres in a half-float channel.
      const unit = 2 ** (Math.floor(Math.log2(d)) - 10)
      prior = Math.round(d / unit) * unit
    }
  }
  return { worst, rejected, oldSky }
}

test('A 535 m/s pilot approach retains stationary 5–30 km ridges as terrain history', () => {
  const close = run(.035), flight = run(pilotDepth(1, 0))
  assert.ok(close.rejected > 0 && close.oldSky > 0)
  assert.equal(flight.rejected, 0)
  assert.equal(flight.oldSky, 0)
  assert.ok(flight.worst < .018)
})
