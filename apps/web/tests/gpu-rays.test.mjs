// node tests/gpu-rays.test.mjs --gpu
import test from 'node:test'
import assert from 'node:assert/strict'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import { globe, goTo, older } from '../src/sandbox/simulation/body.ts'
import { rayFloats, sceneRays, writeRayFields } from '../src/sandbox/light/rays.ts'
import { withGPU } from './gpu-fixture.mjs'

test('ray uniforms update chart, moving-only, disabled and sun states inside a shared view slot', t => {
  t.after(() => goTo())
  const web = { hasStatic: true, root: 29, moving: 7, usable: true, streetRise: 8, terminalBounds: [1, 2, 3, 4, 5, 6] }
  const plan = [-1, -2, 3, 4], toSite = Matrix.Translation(9, -13, 19)
  const plane = { across: [1, 0, 0], up: [0, 0, -1], toward: [0, 1, 0], box: [-10, -20, 30, 40] }
  const data = new Float32Array(rayFloats + 8).fill(-8)
  const floats = (a, b) => Array.from(data.subarray(a + 4, b + 4))
  goTo({ globe: true })
  assert.equal(writeRayFields(data, 4, sceneRays(web, toSite, plan, .25, plane)), 52)
  assert.deepEqual(floats(0, 16), Array.from(toSite.m))
  assert.deepEqual(floats(16, 27), [29, 0, 7, 1, 1, 2, 3, 8, 4, 5, 6])
  assert.equal(data[31], Math.fround(.5 / globe.radius_m))
  assert.deepEqual(floats(28, 48), [...plan, ...plane.across, .25, ...plane.up, 1, ...plane.toward, 0, ...plane.box])
  goTo()
  Object.assign(web, { hasStatic: false, usable: false, streetRise: 0 })
  const bare = sceneRays(web, toSite, plan, 0)
  writeRayFields(data, 4, bare)
  assert.deepEqual(floats(16, 27), [-1, 0, 7, 0, 0, 0, 0, 0, 0, 0, 0])
  assert.equal(data[31], Math.fround(.5 / older.radius_m))
  assert.deepEqual(floats(32, 48), Array(16).fill(0))
  assert.deepEqual([...data.slice(0, 4), ...data.slice(52)], Array(8).fill(-8))
  for (const i of [2, -4, 12]) assert.throws(() => writeRayFields(data, i, bare), RangeError)
})

if (process.argv.includes('--gpu'))
  test('primary and secondary rays match the drawn scene across dock, survey and moving frames', async () => {
    const rows = await withGPU(async () => {
      const { exercise } = await import('/tests/gpu-rays-browser.mjs')
      return exercise(window.fixture)
    })
    console.log(JSON.stringify(rows))
    for (const row of rows) {
      assert(row.error < .00005 && !row.classification, JSON.stringify(row))
      if (row.name === 'disabled') assert.equal(row.hits, 0)
      else assert(row.hits > 20, JSON.stringify(row))
    }
    const [flat, dropped, incoming, movers, fixed] = rows
    assert(flat.shadow && flat.moving && flat.sheltered && flat.glow)
    assert(flat.dark && flat.lit && flat.ambiguous)
    assert.notEqual(dropped.distance, flat.distance)
    assert(incoming.static > 0 && incoming.static < flat.static)
    assert.equal(movers.static, 0)
    assert.equal(fixed.moving, 0)
  })
