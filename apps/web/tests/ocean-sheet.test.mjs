import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Observable } from '@babylonjs/core/Misc/observable.js'
import { ThinEngine } from '@babylonjs/core/Engines/thinEngine.js'
import { oceanGrid, sheet, patchLift, visibleWater } from '../src/sandbox/ocean/sheet.ts'
import { submitWater } from '../src/sandbox/ocean/submission.ts'

const { indices, positions } = oceanGrid()
const radius = 1e6
function view(yaw, pitch, height, fov = 0.8, x = 0, z = 0, aspect = 16 / 9, roll = 0) {
  const eye = new Vector3(x, height, z)
  const gaze = new Vector3(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
  const matrix = Matrix.LookAtRH(eye, eye.add(gaze), Vector3.Up())
    .multiply(Matrix.RotationZ(roll))
    .multiply(Matrix.PerspectiveFovRH(fov, aspect, 0.3, 120000))
  return matrix
}

test('the complete contact sheet is a single closed fan with the original diagonals', () => {
  const { rings, segments } = sheet
  assert.equal(indices.length, 367584)
  assert.equal(positions.length, 3 * (rings * segments + 1))
  assert.equal(patchLift, 18)
  let k = 0
  for (let r = 0; r < rings; r++) {
    for (let j = 0; j < segments; j++) {
      const a = 1 + r * segments + j
      const b = a + 1 - (j === segments - 1 ? segments : 0)
      assert.equal(indices[k++], r ? a - segments : 0)
      assert.equal(indices[k++], a)
      assert.equal(indices[k++], b)
      if (r) {
        assert.equal(indices[k++], a - segments)
        assert.equal(indices[k++], b)
        assert.equal(indices[k++], b - segments)
      }
    }
  }
  assert.equal(k, indices.length)
})

// Independent per-vertex interval test. A dropped triangle must put
// all three corners beyond the SAME plane even at opposite displacements.
function witness(m, height, roller) {
  const bits = new Uint8Array(positions.length / 3)
  for (let i = 0; i < bits.length; i++) {
    const x = positions[3 * i],
      z = positions[3 * i + 2],
      r = Math.hypot(x, z)
    const gap = r * 0.031 + 0.22
    const drift = r < 86 ? (4 * height) / gap : 0
    const lift = 1 + 6 * height + 4 * Math.abs(roller) + 1 + 1.68 + (gap < 30 ? patchLift : 0)
    const fall = ((Math.abs(x) + drift) ** 2 + (Math.abs(z) + drift) ** 2) / (2 * radius)
    for (let k = 0; k < 4; k++) {
      const j = k >> 1,
        sign = k & 1 ? -1 : 1
      const a = sign * m[j] - m[3],
        b = sign * m[j + 4] - m[7],
        c = sign * m[j + 8] - m[11]
      const centre = a * x + c * z + sign * m[j + 12] - m[15]
      if (centre > Math.abs(b) * (fall + lift) + (Math.abs(a) + Math.abs(c)) * drift) bits[i] |= 1 << k
    }
  }
  return bits
}

test('moving lenses preserve every potentially visible triangle and the exact order at the seam', () => {
  const select = visibleWater(indices, radius),
    start = indices.slice()
  let omitted = 0
  const heights = [-5, 0.4, 5, 38, 90, 135, 1210, 5200, 12400, 38400]
  for (let i = 0; i < 60; i++) {
    const yaw = i * 2.399963,
      pitch = (2.1 * ((i * 11) % 29)) / 29 - 0.45
    const swell = [0, 0.55, 2.1, 6][i % 4],
      roller = [0, 0.85, 2.1][i % 3]
    const m = view(
      yaw,
      pitch,
      heights[i % 10],
      [0.24, 0.8, 1.21][i % 3],
      (i % 4) * 51,
      (-i % 7) * 113,
      [0.625, 1, 16 / 9, 2.5][i % 4],
      i * 0.317,
    ).m
    // Exercise nonzero lens jitter on both axes.
    m[8] += ((i % 3) - 1) / 220
    m[9] += ((i % 5) - 2) / 260
    const kept = select(m, swell, roller)
    assert.equal(select(m, swell, roller), kept)
    const bits = witness(m, swell, roller)
    let j = 0
    for (let k = 0; k < indices.length; k += 3) {
      const a = indices[k],
        b = indices[k + 1],
        c = indices[k + 2]
      if (a === kept[j] && b === kept[j + 1] && c === kept[j + 2]) j += 3
      else {
        if (!(bits[a] & bits[b] & bits[c])) assert.fail('missed triangle ' + k / 3 + ' in pose ' + i)
        omitted++
      }
    }
    assert.equal(j, kept.length)
  }
  assert.ok(omitted > 2e6)
  assert.deepEqual(indices, start)
})

test('unbounded waves and lens transforms use the full mesh without poisoning a cached view', () => {
  const select = visibleWater(indices, radius)
  const normal = view(0.7, 0.5, 130).m
  const range = select(normal, 0.35, 0.7)
  assert.notEqual(range, indices)
  for (const [i, v] of [
    [0, 12.1],
    [13, -6e5],
    [11, NaN],
    [7, Infinity],
  ]) {
    const unsafe = normal.slice()
    unsafe[i] = v
    assert.equal(select(unsafe, 0.35, 0.7), indices)
  }
  assert.equal(select(normal, -0.35, 0.7), indices)
  assert.equal(select(normal, 0.35, Infinity), indices)
  assert.equal(visibleWater(indices, 100)(normal, 0.35, 0.7), indices)
  assert.equal(select(normal, 0.35, 0.7), range)
})

test('the wide ocean discards most of the sheet and rotates without stale indices', () => {
  const select = visibleWater(indices, radius)
  const a = view(0, 0.84, 5200).m,
    b = view(Math.PI / 2, 0.84, 5200).m
  const first = select(a, 0.55, 0.85),
    keep = first.slice()
  assert.ok(first.length > 0 && first.length < indices.length * 0.2)
  const turn = select(b, 0.55, 0.85)
  assert.equal(turn.length, first.length)
  assert.notEqual(turn, first)
  assert.notDeepEqual(turn, keep)
  assert.deepEqual(select(a, 0.55, 0.85), keep)
  assert.equal(select(view(0, -1.4, 5200).m, 0.55, 0.85).length, 0)
})

test('a short sea draw leaves probes, following meshes, device restoration and disposal intact', () => {
  const calls = []
  const engine = Object.create(ThinEngine.prototype)
  const fields = {
    version: 2,
    currentRenderPassId: 3,
    getCaps: () => ({ vertexArrayObject: true }),
    onContextRestoredObservable: new Observable(),
    createIndexBuffer: (data) => {
      calls.push('create')
      return { size: data.length }
    },
    updateDynamicIndexBuffer: (buf, data) => {
      calls.push('update')
      buf.size = data.length
    },
    recordVertexArrayObject: () => {
      calls.push('record')
      return {}
    },
    bindVertexArrayObject: (_, buf) => calls.push(['draw', buf.size]),
    releaseVertexArrayObject: () => calls.push('release'),
    _releaseBuffer: () => calls.push('dispose'),
  }
  for (const [key, value] of Object.entries(fields)) Object.defineProperty(engine, key, { value, writable: true })
  const camera = { renderPassId: 3 },
    scene = {
      activeCamera: camera,
      metadata: {},
      getEngine: () => engine,
      getTransformMatrix: () => clip,
    }
  const sub = { indexCount: indices.length, indexStart: 0, effect: {} },
    water = { fillMode: 0 }
  const world = Matrix.Identity()
  let clip = view(0, 0.84, 5200)
  const mesh = {
    getScene: () => scene,
    getWorldMatrix: () => world,
    getIndices: () => indices,
    subMeshes: [sub],
    material: water,
    geometry: { getVertexBuffers: () => ({}) },
    onBeforeDrawObservable: new Observable(),
    onAfterRenderObservable: new Observable(),
  }
  const renderer = submitWater(mesh, water, indices, radius)
  function draw(short) {
    const prev = calls.length
    mesh.onBeforeDrawObservable.notifyObservers(mesh)
    if (short) {
      assert.ok(sub.indexCount > 0 && sub.indexCount < indices.length)
      assert.deepEqual(calls.at(-1), ['draw', sub.indexCount])
    } else {
      assert.equal(calls.length, prev)
      assert.equal(sub.indexCount, indices.length)
    }
    mesh.onAfterRenderObservable.notifyObservers(mesh)
    assert.equal(sub.indexCount, indices.length)
  }
  draw(false)
  renderer.update(0.55, 0.85)
  draw(true)
  draw(true)
  assert.equal(calls.filter((c) => c === 'create').length, 1)
  assert.ok(!calls.includes('update'))
  clip = view(Math.PI / 2, 0.84, 5200)
  draw(true)
  assert.equal(calls.filter((c) => c === 'update').length, 1)
  scene.metadata.portCapture = true
  draw(false)
  scene.metadata.portCapture = false
  engine.currentRenderPassId = 5
  draw(false)
  engine.currentRenderPassId = 3
  world.setTranslationFromFloats(2, 0, 0)
  draw(false)
  world.setTranslationFromFloats(0, 0, 0)
  engine.onContextRestoredObservable.notifyObservers(engine)
  draw(true)
  assert.equal(calls.filter((c) => c === 'create').length, 2)
  sub.effect = {}
  draw(true)
  assert.equal(calls.filter((c) => c === 'record').length, 3)
  renderer.dispose()
  draw(false)
  assert.equal(calls.at(-1), 'dispose')
})
