// Node 24. The skyline worker must use the same elevation and approach discs
// as flight before the city's full building catalogue has finished uploading.
import { test } from 'node:test'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import assert from 'node:assert/strict'
import { Scene } from '@babylonjs/core/scene.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { flightStands } from '../src/sandbox/berths/operations.ts'
import foundations from '../src/sandbox/urban/admiralty/foundations.json' with { type: 'json' }

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name))
        name += existsSync(new URL(name + '.ts', context.parentURL)) ? '.ts' : '/index.ts'
    }
    return next(name, context)
  },
  load(url, context, next) {
    if (url.endsWith('/sandbox/light/pipeline.ts'))
      return { format: 'module', shortCircuit: true, source: 'export const pipelineOf = () => true' }
    return next(url, context)
  },
})
const { passenger } = await import('../src/sandbox/view/passenger.ts')
const { distantPort } = await import('../src/sandbox/port/distant.ts')
const { Works } = await import('../src/sandbox/port/kit.ts')
const { uploadWorks } = await import('../src/sandbox/port/upload.ts')
const { royalApron } = await import('../src/sandbox/urban/admiralty/apron.ts')
hooks.deregister()

for (const [role, theme] of ['alpine', 'badlands', 'ice'].entries()) {
  test(theme + ' both upper pads remain marked at their flight datum through both handoffs', (t) => {
    const engine = new NullEngine()
    const scene = new Scene(engine)
    const before = globalThis.Worker
    let worker
    globalThis.Worker = class {
      constructor() { worker = this }
      postMessage() {}
      terminate() {}
    }
    const start = scene.materials.length
    const preview = distantPort(scene, { theme, port: true, seed: 2026 })
    t.after(() => {
      if (before === undefined) delete globalThis.Worker
      else globalThis.Worker = before
      preview.dispose()
      scene.dispose()
      engine.dispose()
    })
    let ready = false
    t.mock.method(Mesh.prototype, 'isReady', () => ready)
    const [x, z, rise, c, s] = foundations[theme].axis
    const plan = {
      base: 180,
      central: [[20, 20, 12, 12, 24]],
      districts: [],
      capital: { gate: [x, z, 180 + rise, rise, c, s, role] },
    }
    const gate = passenger(theme)
    assert(gate.index.length > 0 && gate.index.every(i => i * 3 < gate.position.length))
    assert(gate.position.every(Number.isFinite) && gate.color.every(Number.isFinite))
    assert.equal(gate.normal.length, gate.position.length)
    const post = () => worker.onmessage({ data: { gate } })
    if (role === 0) post()
    preview.survey(plan)
    const upper = scene.getTransformNodeByName('Port • upper terminal')
    const visible = () => upper.getChildMeshes().filter(m => m.isEnabled())
    assert.equal(visible().length, 1)
    if (role === 1) {
      const first = visible()[0]
      post()
      scene.onBeforeRenderObservable.notifyObservers(scene)
      assert.equal(visible()[0], first)
      ready = true
      scene.onBeforeRenderObservable.notifyObservers(scene)
      assert(first.isDisposed())
    }
    assert(preview.retireField())
    assert.equal(visible().length, 1)
    assert.equal(preview.root.getChildMeshes().length, 1)
    const stands = flightStands(theme).filter(s => s.type === 'upper')
    assert.equal(stands.length, 2)
    for (const [i, stand] of stands.entries()) {
      const u = i ? 196 : -196
      const aim = Vector3.TransformCoordinates(new Vector3(u, 0, 356), upper.computeWorldMatrix(true))
      assert(Math.abs(aim.x - stand.x) < 1e-4)
      assert(Math.abs(aim.y - plan.base - stand.deck) < 1e-4)
      assert(Math.abs(aim.z - stand.z) < 1e-4)
      const markings = new Set()
      for (let v = 0; v < gate.position.length; v += 3) {
        if (Math.hypot(gate.position[v] - u, gate.position[v + 2] - 356) >= 110) continue
        assert(gate.position[v + 1] <= .001)
        const tint = 4 * v / 3
        if (gate.color[tint + 3] === 0) markings.add(gate.color[tint])
      }
      assert(markings.size >= 3)
    }
    preview.dispose()
    post()
    assert.equal(scene.meshes.length, 0)
    assert.equal(scene.materials.length, start)
  })
}

test('Frost uploads the heated surface mask on both upper decks at every detail level', (t) => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const root = new TransformNode('terminal', scene)
  const material = new StandardMaterial('port metal', scene)
  t.after(() => { scene.dispose(); engine.dispose() })
  for (const level of [0, 1, 2]) {
    const works = new Works()
    royalApron(works, 'ice', level)
    const mesh = uploadWorks(works, material, root, 'Terminal apron')
    const positions = mesh.getVerticesData('position')
    const faces = mesh.getVerticesData('portFace')
    const normals = mesh.getVerticesData('normal')
    assert.ok(faces)
    for (const east of [-196, 196]) {
      let covered = 0
      for (let i = 0; i < positions.length; i += 3) {
        if (Math.abs(positions[i + 1]) > 0.001 || normals[i + 1] < 0.9) continue
        if (Math.hypot(positions[i] - east, positions[i + 2] - 356) > 100) continue
        assert.equal(faces[4 * i / 3], -1, 'unheated pad vertex at ' + positions[i] + ', ' + positions[i + 2])
        covered++
      }
      assert.ok(covered > 100, 'missing touchdown geometry at level ' + level)
    }
    mesh.dispose()
  }
})
