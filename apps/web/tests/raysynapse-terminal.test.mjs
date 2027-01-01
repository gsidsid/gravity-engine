import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import { terminalArchive, terminalDrawings } from '../scripts/terminal-detail.mjs'
import { errorScale } from '../src/raysynapse/detail.ts'
import { TerminalDetail } from '../src/raysynapse/terminal.ts'
import { terminalIndices, terminalSource } from '../src/raysynapse/terminalStock.ts'

test('approach drawings keep every light, window and sign on original triangles across both index widths', async t => {
  const models = []
  for (const pair of terminalDrawings('alpine')) {
    if (pair[0] === 'command' || pair[0] === 'harbour main chord') models.push(pair)
    if (models.length === 2) break
  }
  assert.equal(models.length, 2)
  const archive = await terminalArchive('alpine', models)
  const bytes = Buffer.from(archive.data, 'base64')
  const signal = new AbortController().signal
  t.mock.method(globalThis, 'fetch', async () => new Response(bytes))
  const read = await terminalIndices(archive, signal)
  const widths = new Set()
  for (const [name, { data: { position, indices, uv }, panel }] of models) {
    const drawing = archive.drawings[name]
    assert.equal(drawing.source, await terminalSource(position, Array.from(indices), panel))
    const changed = new Float32Array(panel)
    changed[2] += 1
    assert.notEqual(drawing.source, await terminalSource(position, indices, changed))
    const stock = i => panel[4 * i + 2]
    const protectedFaces = list => {
      const faces = []
      for (let i = 0; i < list.length; i += 3) {
        const a = list[i], b = list[i + 1], c = list[i + 2]
        assert.equal(stock(a), stock(b))
        assert.equal(stock(a), stock(c))
        const m = stock(a)
        if (m < 64 || m === 70 || m === 71 || m >= 75 || uv[2 * a] >= 0) faces.push([a, b, c].join('/'))
      }
      return faces.sort()
    }
    const held = protectedFaces(indices)
    assert.ok(held.length > 1000)
    const levels = read(drawing, position.length / 3)
    assert.ok(levels.length)
    let error = 0, count = indices.length
    for (const level of levels) {
      assert.ok(level.error >= error && level.index.length < count * .8)
      widths.add(level.index.BYTES_PER_ELEMENT)
      assert.deepEqual(protectedFaces(level.index), held)
      count = level.index.length
      error = level.error
    }
  }
  assert.deepEqual(widths, new Set([2, 4]))
  assert.equal(await terminalIndices(archive, AbortSignal.abort()), undefined)
  bytes[bytes.length - 1] ^= 1
  assert.equal(await terminalIndices(archive, signal), undefined)
})

test('a single surveyed placement follows the display lens, a rebase and a change of camera', () => {
  const full = {}, level = { count: 12, error: 1 }
  const section = new TerminalDetail(full, { center: { x: 0, y: 0, z: 0 }, radius: 40 }, [level])
  const view = Matrix.PerspectiveFovLH(.8, 16 / 9, .1, 100000)
  const world = Matrix.Identity()
  const placement = Float32Array.from(Matrix.Translation(0, 0, 3000).m)
  const scene = {
    activeCamera: {},
    getEngine: () => ({ getRenderWidth: screen => screen ? 1280 : 640, getRenderHeight: screen => screen ? 720 : 360 }),
    getTransformMatrix: () => view,
  }
  const mesh = {
    thinInstanceCount: 1,
    _thinInstanceDataStorage: { matrixData: placement },
    geometry: { getIndexBuffer: () => full },
    getScene: () => scene,
    getWorldMatrix: () => world,
  }
  assert.equal(section.select(mesh), level)
  view.copyFrom(Matrix.PerspectiveFovLH(.16, 16 / 9, .1, 100000))
  assert.equal(section.select(mesh), undefined)
  view.copyFrom(Matrix.PerspectiveFovLH(.8, 16 / 9, .1, 100000))
  world.setTranslationFromFloats(0, 0, -1600)
  assert.equal(section.select(mesh), undefined, 'wait for hysteresis')
  scene.activeCamera = {}
  assert.equal(section.select(mesh), level, 'independent camera')
  placement[14] = 2550
  assert.equal(section.select(mesh), undefined, 'restore at display resolution')
  placement[14] = 6000
  mesh.thinInstanceCount = 2
  assert.equal(section.select(mesh), undefined, 'unrelated placements')
  mesh.thinInstanceCount = 1
  mesh.geometry.getIndexBuffer = () => ({})
  assert.equal(section.select(mesh), undefined, 'geometry replaced')
})

test('the curved chart bounds projected error near the horizon and retains close geometry', () => {
  const view = Matrix.PerspectiveFovLH(.8, 1, .1, 100000).m
  const world = Matrix.Translation(5000, 0, 2000).m
  const bounds = { center: { x: 10, y: 0, z: 30 }, radius: 130 }
  const flat = errorScale(view, world, bounds, 800, 800)
  assert.ok(errorScale(view, world, bounds, 800, 800, .5 / 1000000) > flat)
  assert.equal(errorScale(view, Matrix.Identity().m, bounds, 800, 800, .5 / 1000000), Infinity)
})
