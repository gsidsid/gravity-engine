import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'

// Optionally supply a clean raise.ts for a direct paired replay. Resolve
// both against the same dependencies, toggling only the surface pipeline.
const stock = process.env.PORT_RAISE_REFERENCE
const loader = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name === '../light/pipeline' && context.parentURL.includes('/port/raise.ts'))
        return { shortCircuit: true, url: 'data:text/javascript,export const pipelineOf=s=>s.lit' }
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
      if (/^\.\.?\//.test(name) && !/[.](ts|js)$/.test(name))
        name += existsSync(new URL(name + '.ts', context.parentURL)) ? '.ts' : '/index.ts'
    }
    return next(name, context)
  },
  load(url, context, next) {
    if (url.endsWith('/port/raise.ts?stock'))
      return { format: 'module-typescript', shortCircuit: true, source: readFileSync(stock, 'utf8') }
    return next(url, context)
  },
})
const { Works } = await import('../src/sandbox/port/kit.ts')
const { Yard } = await import('../src/sandbox/port/fabrication.ts')
const { openWeb } = await import('../src/sandbox/light/web.ts')
const { raiseAtOnce } = await import('../src/sandbox/port/raise.ts')
const reference = stock && (await import('../src/sandbox/port/raise.ts?stock')).raiseAtOnce
loader.deregister()

function fixture(t, raise, tracks = false) {
  const engine = new NullEngine({ renderWidth: 1280, renderHeight: 720 })
  const scene = new Scene(engine), root = new TransformNode('yard', scene)
  const camera = scene.activeCamera = new FreeCamera('flight', Vector3.Zero(), scene)
  camera.minZ = .2
  camera.maxZ = 52000
  scene.lit = true
  openWeb(scene).hide(root)
  t.after(() => { scene.dispose(); engine.dispose() })
  // NullEngine has no resident memory. Mirror exactly the prefix sent to
  // each buffer so stale bytes across widening and restore cannot pass.
  const gpu = new WeakMap()
  let calls = 0, bytes = 0, ready = false
  const create = engine.createDynamicVertexBuffer.bind(engine)
  engine.createDynamicVertexBuffer = (data, ...rest) => {
    const b = create(data, ...rest)
    const mirror = typeof data === 'number' ? new Uint8Array(data) :
      new Uint8Array(data.buffer, data.byteOffset, data.byteLength).slice()
    b.capacity = mirror.length
    gpu.set(b, mirror)
    return b
  }
  const update = engine.updateDynamicVertexBuffer.bind(engine)
  engine.updateDynamicVertexBuffer = (b, data, start = 0, length = data.byteLength) => {
    gpu.get(b).set(new Uint8Array(data.buffer, data.byteOffset, length), start)
    calls++
    bytes += length
    update(b, data, start, length)
  }
  const material = new StandardMaterial('steel', scene)
  material.isReadyForSubMesh = () => ready
  const yard = new Yard(new Works()), approaches = []
  const poses = Array.from({ length: 2048 }, (_, i) => [
    37 * ((i % 32) - 16), i % 5, 52 * ((i >> 5) - 18), .37 * i,
    .6 + i % 9 * .2, 1.4, 1, .04, -.13,
  ])
  poses.push([0, 0, 160], [0, 0, -160], [0, 0, 0], [0, 0, 0], [0, 0, 28000])
  const post = g => g.box(0x718696, [0, 2, 0], [2, 4, 2])
  const deck = g => {
    post(g)
    for (let i = 0; i < 45; i++) g.box(0x556070, [0, .05 * i, 1], [.45, .03, .12])
  }
  // A static-pose motion track provides the uncached reference for
  // ordinary roads. Shells have separate lens rules and use stock only.
  const order = (name, model) => tracks ? yard.motion(name, model, ...poses.map(p => () => p))
    : yard.order(name, model, ...poses)
  order('District streets', deck)
  order('Surface • service lanes', post)
  yard.detail('District streets', deck, 96, (d, near) => { approaches.push([d, near]) })
  if (stock) order('Skyline', deck)
  const live = raise(yard, root, { material, street: material, apron: material })
  return {
    frame(i, restore = false) {
      const travel = i < 20 ? i : 40 - i
      root.position.set(i >= 25 ? -114 : 0, i >= 25 ? -30 : 0, -travel * 28)
      root.rotation.y = i >= 25 ? .27 : 0
      root.scaling.set(i >= 25 ? 1.1 : 1, .9, 1)
      camera.position.set(0, 12, travel * 6)
      camera.rotation.y = i <= 12 ? .012 * i : .237 * (i - 12)
      camera.fov = i < 10 || i >= 25 ? .82 : .39
      camera.getViewMatrix(true)
      scene.activeCamera = i === 30 ? null : camera
      scene.activeCameras = i === 27 ? [camera] : null
      scene.lit = i !== 26
      ready = i >= 3
      if (restore) for (const m of scene.meshes) m.getVertexBuffer('world0')?._rebuild()
      live.update(i / 30, i !== 15)
    },
    snapshot() {
      const parts = scene.meshes.filter(m => m.metadata?.gravityMobile).map(m => {
        const n = m.thinInstanceCount, matrix = m._thinInstanceDataStorage.matrixData
        const rows = new Uint8Array(matrix.buffer, matrix.byteOffset, 64 * n)
        if (n) assert.deepEqual(gpu.get(m.getVertexBuffer('world0').getBuffer()).subarray(0, rows.length), rows, m.name)
        return [m.name, m.isVisible, n, rows]
      })
      return { parts, approaches, calls, bytes }
    },
  }
}

test('port flight preserves row order and submitted bytes across close, proxy, turn, restore and rebase', t => {
  const actual = fixture(t, raiseAtOnce)
  const control = fixture(t, reference || raiseAtOnce, !stock)
  let far = 0, near = 0, hidden = 0
  for (let i = 0; i <= 40; i++) {
    for (const side of [actual, control]) side.frame(i, i === 7 || i === 23)
    const view = actual.snapshot()
    assert.deepEqual(view, control.snapshot(), 'frame ' + i)
    for (const [name, visible, count] of view.parts) {
      if (!visible) hidden++
      if (name.includes(' • far')) far += count
      if (name.includes(' • close')) near += count
    }
    if (i === 9) {
      for (const side of [actual, control]) side.frame(i)
      assert.equal(actual.snapshot().calls, view.calls)
    }
  }
  assert(far && near && hidden)
  const { calls, bytes } = actual.snapshot()
  t.diagnostic(JSON.stringify({ stock: !!stock, calls, bytes, far, near, hidden }))
  if (!stock) return
  // Isolate the synchronous visibility update. No rendering, workers or
  // gameplay timing. Alternate order and exclude the first two sweeps.
  const ms = [[], []]
  for (let pass = 0; pass < 12; pass++) {
    for (const k of pass % 2 ? [1, 0] : [0, 1]) {
      const side = k ? actual : control, start = performance.now()
      for (let i = 0; i <= 40; i++) side.frame(i)
      if (pass >= 2) ms[k].push((performance.now() - start) / 41)
    }
  }
  t.diagnostic(JSON.stringify({ control: ms[0], trial: ms[1] }))
})
