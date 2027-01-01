// node tests/gpu-street-coat.test.mjs [--gpu]
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { withGPU } from './gpu-fixture.mjs'
import { StreetFaces, capacity, streetMirrors, streetCoat } from '../src/sandbox/citykit/roadlights/streetscape.ts'
import { shadeStage } from '../src/sandbox/light/shade.wgsl.ts'

test('coating survey selects real nearby walls, refreshes only after motion and retires cleanly', t => {
  const scene = new Scene(new NullEngine())
  t.after(() => { scene.dispose(); scene.getEngine().dispose() })
  const root = new TransformNode('city', scene)
  const eye = { x: 0, y: 2, z: 0 }
  const fronts = Array.from({ length: 24 }, (_, i) => [7+i*5, 0, 4, 10, 0, 20, 1, 0])
  const walls = [...fronts].reverse()
  walls.unshift([1, 0, 1.9, 10, 0, 20, 1, 0], [0, 0, 8, 6, 0, 3, 1, 0])
  let queries = 0
  const mirrors = streetMirrors(root, 'ice', () => { queries++; return walls })
  assert.equal(streetCoat(scene, 1), undefined)
  mirrors.update(eye)
  const { faces } = streetCoat(scene, 1)
  assert.equal(faces.count, capacity)
  for (let i = 0; i < capacity; i++) assert.equal(faces.rows[i*8], fronts[i][0])
  assert.ok(faces.range < fronts[capacity-1][0] - 4)
  mirrors.update({ ...eye, y: 2.8 })
  assert.equal(queries, 1)
  assert.equal(streetCoat(scene, 0), undefined)
  root.setEnabled(false)
  assert.equal(streetCoat(scene, 1), undefined)
  root.setEnabled(true)
  mirrors.update({ ...eye, y: 152 })
  assert.equal(queries, 2)
  assert.equal(streetCoat(scene, 1), undefined)
  mirrors.update(eye)
  root.dispose()
  assert.equal(streetCoat(scene, 1), undefined)
  const empty = new StreetFaces()
  empty.update(eye, () => [])
  assert.equal(empty.count, 0)
})

test('flight and laboratory share the same street binding, the open route omits it', () => {
  for (const traced of [true, false]) {
    const normal = shadeStage(traced), close = shadeStage(traced, true)
    assert.deepEqual(normal.samplerNames, close.samplerNames)
    assert.ok(!normal.uniformNames.includes('blockRow'))
    assert.ok(close.uniformNames.includes('blockRow'))
    assert.ok(!normal.fragmentShader.includes('streetElevation'))
  }
})

if (process.argv.includes('--gpu')) {
  test('body and glass meet the flat shadow survey while independently moving objects stay in world space', async () => {
    const receivers = await withGPU(async () => {
      const { curvedReceivers } = await import('/tests/gpu-street-coat-browser.mjs')
      return curvedReceivers(window.fixture)
    })
    assert.deepEqual(receivers.slice(0, 3), [[1, 1], [1, 1], [1, 1]])
    for (const [sky, sun] of receivers.slice(3)) {
      assert.ok(Math.abs(sky-.37) < .001)
      assert.equal(sun, 0)
    }
  })

  test('the corner flashing joins two lit orientations, and exits, occluders and misses stay on the probe', async () => {
    const rows = await withGPU(async () => {
      const { streetCorners } = await import('/tests/gpu-street-coat-browser.mjs')
      return streetCorners(window.fixture)
    })
    for (const pixel of rows.slice(0, 3)) {
      assert.ok(pixel[3] > .995, JSON.stringify(rows))
      assert.ok(pixel[0] > .01)
      for (let c = 0; c < 3; c++) assert.ok(Math.abs(pixel[c]-rows[1][c]) < .002, JSON.stringify(rows))
    }
    for (const pixel of rows.slice(3)) assert.ok(pixel[3] < .001, JSON.stringify(rows))
  })

  test('D7 paint and glass receive steady street reflections, without changing the rest of the frame', async () => {
    const result = await withGPU(async () => {
      const { park } = await import('/tests/gpu-street-coat-browser.mjs')
      const lot = await park(window.fixture)
      try {
        const { rows, drift } = await lot.compare()
        return { rows, drift }
      } finally { lot.dispose() }
    }, undefined, { width: 640, height: 360 })
    for (const id of [249, 250]) assert.ok(result.rows[id]?.changed > 50, JSON.stringify(result))
    for (const [id, row] of Object.entries(result.rows)) {
      if (![249, 250].includes(Number(id))) assert.equal(row.changed, 0, JSON.stringify(result))
    }
    assert.equal(result.drift, 0, JSON.stringify(result))
  })

  test('laboratory paths bind the same street pass with the traced distance guide', async () => {
    const result = await withGPU(async () => {
      history.replaceState(null, '', '?light=paths')
      const { park } = await import('/tests/gpu-street-coat-browser.mjs')
      const lot = await park(window.fixture, { night: true })
      try {
        lot.survey.update(lot.camera.position)
        await lot.draw()
        const { canvas, read } = window.fixture
        const lit = await read(lot.pipe.targets.lit.texture)
        return { filter: canvas.dataset.lightFilter, finite: lit.every(Number.isFinite) }
      } finally { lot.dispose() }
    }, undefined, { width: 320, height: 180 })
    assert.deepEqual(result, { filter: 'compute', finite: true })
  })
}
