import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { pathGrid } from '../src/sandbox/light/pathGrid.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { Pipeline } = await import('../src/sandbox/light/pipeline.ts').finally(() => hooks.deregister())

// Capture the actual uniforms at the first draw, before temporal filtering.
function trace(p, web = { root: 64, usable: true, moving: 1, hasStatic: false }) {
  const uniforms = {}, done = new Error('draw'), noop = () => {}
  const effect = {
    setMatrix(name, m) { uniforms[name] = m },
    setFloat4(name, ...v) { uniforms[name] = v },
    setFloat: noop, setVector3: noop, setColor3: noop, _bindTexture: noop,
  }
  Object.assign(p, {
    drawing: true, lit: false, count: 0, engine: { getRenderingCanvas: noop },
    web, grid: pathGrid(0),
    images: { current: { past: [{}, { textures: [] }] } },
    rain: noop, charts: noop, see: noop, surfaces: noop, towardSun: noop,
    bind(name) { assert.equal(name, 'trace'); return effect },
    draw() { throw done },
  })
  assert.throws(() => p.light(), error => error === done)
  const { x, y, dx, dy } = pathGrid(0)
  assert.deepEqual(uniforms.pathGrid, [x, y, dx, dy])
  return uniforms
}

test('the trace pass skips an empty root while preserving ship, port and rebuild state', () => {
  const p = Object.assign(Object.create(Pipeline.prototype), { frame: {} })
  const web = { root: 695320, usable: true, moving: 6, hasStatic: false }
  assert.deepEqual(trace(p, web).roots, [-1, 0, 6, 1])
  web.hasStatic = true
  assert.deepEqual(trace(p, web).roots, [695320, 0, 6, 1])
  web.usable = false
  assert.deepEqual(trace(p, web).roots, [695320, 0, 6, 0])
  web.hasStatic = false
  web.usable = true
  assert.deepEqual(trace(p, web).roots, [-1, 0, 6, 1])
})

test('rays remain on the hull from open water through a rotated town and back into flight', () => {
  const p = Object.assign(Object.create(Pipeline.prototype), {
    toSolids: Matrix.Identity(), siteBefore: Matrix.Translation(41, 3, 1024),
    shipBefore: Matrix.Translation(0, 3, 0), frame: {},
  })
  const node = (world, enabled = true) => ({
    isEnabled: () => enabled, computeWorldMatrix: () => world,
  })
  const current = Matrix.Translation(359, -4.1, -1813)
  const adjacent = Matrix.RotationY(.34).multiply(Matrix.Translation(-680, -144, 864))
  const water = Matrix.Translation(0, -72.04237, 0)
  const high = Matrix.Translation(14600, -124900, -23600)
  const body = Matrix.RotationY(-.2).multiply(Matrix.Translation(2, 1, -2))
  const point = new Vector3(4, 3, -1)
  const visible = Vector3.TransformCoordinates(point, body)
  function step(anchor, site, raySite, expected) {
    p.frame = { ground: node(anchor), incoming: node(current), site, raySite }
    p.toSite = Matrix.Invert(anchor)
    const history = p.toSite.clone()
    p.placeSolids()
    const m = trace(p)
    assert.equal(m.toSite, p.toSolids)
    assert.equal(m.siteBefore, p.siteBefore)
    assert.equal(m.shipBefore, p.shipBefore)
    assert.deepEqual(p.toSite.m, history.m)
    assert.deepEqual(m.toSite.m, expected.m)
    const actor = Vector3.TransformCoordinates(point, body.multiply(p.toSolids))
    const ray = Vector3.TransformCoordinates(visible, m.toSite)
    assert.ok(Vector3.Distance(actor, ray) < .001)
  }
  const identity = Matrix.Identity()
  step(water, undefined, undefined, identity)
  step(high, node(current, false), node(adjacent, false), identity)
  step(high, undefined, node(adjacent), Matrix.Invert(adjacent))
  step(current, node(current), node(adjacent), Matrix.Invert(current))
  step(high, node(current, false), node(adjacent), Matrix.Invert(adjacent))
  step(water, undefined, undefined, identity)
})
