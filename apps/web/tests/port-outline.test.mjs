// node --test apps/web/tests/port-outline.test.mjs
import { test } from 'node:test'
import { registerHooks } from 'node:module'
import assert from 'node:assert/strict'
import { Scene } from '@babylonjs/core/scene.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { outline } from '../src/sandbox/view/outline.ts'
import range from '../src/sandbox/port/layout.json' with { type: 'json' }
import frost from '../src/sandbox/port/layout-ice.json' with { type: 'json' }
import copper from '../src/sandbox/copper/layout.json' with { type: 'json' }
import fields from '../src/sandbox/berths/airfields.json' with { type: 'json' }

// The NullEngine has no four-target surface pass. Exercise the actual mesh,
// thin-instance and shader adapter while controlling worker and compile order.
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
  load(url, context, next) {
    if (url.endsWith('/sandbox/light/pipeline.ts'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export const pipelineOf = scene => scene.metadata?.lit',
      }
    return next(url, context)
  },
})
const { distantPort, nearbyPort } = await import('../src/sandbox/port/distant.ts')
hooks.deregister()

const plans = { alpine: range, ice: frost, badlands: copper }
function survey(theme) {
  const { piers, bays, terraces } = fields[theme]
  const central = [...plans[theme], ...piers.map((row) => row.slice(0, 5))]
  for (const [x, z] of bays)
    for (const s of [-1, 1])
      central.push([x + 84 * s, z, 24, 103, 142], [x, z + 81.5 * s, 60, 21.5, 112])
  return {
    version: 2,
    base: 180,
    central,
    terraces,
    roads: [],
    districts: [
      {
        x: 3600,
        z: 4150,
        halfX: 230,
        halfZ: 175,
        base: 136,
        openGround: true,
        kind: 'habitat',
        seed: 13,
        uses: ['habitat', 'plant'],
        blocks: [
          [3540, 4135, 45, 57, 260],
          [3675, 4135, 54, 61, 96],
        ],
        spans: [[3603, 4145, 18, 5, 29]],
      },
    ],
  }
}
function unpack(blocks) {
  const rows = []
  for (const block of blocks) {
    const { matrix, position, index, normal, color } = block
    assert(index.length > 0 && index.length % 3 === 0)
    assert(index.every((i) => i < position.length / 3))
    assert.equal(normal.length, position.length)
    assert.equal(color.length, (position.length * 4) / 3)
    for (const attr of [matrix, position, normal, color]) assert(attr.every(Number.isFinite))
    const low = [Infinity, Infinity, Infinity],
      high = [-Infinity, -Infinity, -Infinity]
    position.forEach((v, i) => {
      low[i % 3] = Math.min(v, low[i % 3])
      high[i % 3] = Math.max(v, high[i % 3])
    })
    assert.deepEqual(low, [-1, 0, -1])
    assert.deepEqual(high, [1, 1, 1])
    for (let i = 0; i < matrix.length; i += 16)
      rows.push([
        matrix[i + 12],
        matrix[i + 14],
        matrix[i],
        matrix[i + 10],
        matrix[i + 13] + matrix[i + 5],
      ])
  }
  return rows.map((r) => r.map(Math.fround)).sort()
}
for (const theme of Object.keys(plans))
  test(
    theme + ' starts at the surveyed footprint and height, including the belt and open bay throats',
    () => {
      const plan = survey(theme),
        first = outline(plan, theme)
      const { terminal, arrivals, districts } = first
      const match = (blocks) =>
        blocks
          .filter((b) => b[4] > 3)
          .map((r) => r.map(Math.fround))
          .sort()
      assert.deepEqual(unpack(terminal), match(plans[theme]))
      const facilities = plan.central.slice(plans[theme].length)
      for (const [x, z, u, v, , h] of plan.terraces) facilities.push([x, z, u, v, h])
      assert.deepEqual(unpack(arrivals), match(facilities))
      for (const [x, z] of fields[theme].bays)
        for (const [e, s, u, v] of unpack(arrivals)) {
          assert(
            Math.abs(x - e) >= 60 + u || Math.abs(z - s) >= 60 + v,
            'The preview obstructed an open bay',
          )
        }
      assert.deepEqual(unpack(districts), [
        [3540, 4135, 45, 57, 216],
        [3603, 4145, 18, 5, -15],
        [3675, 4135, 54, 61, 52],
      ])
      assert(
        terminal.length + arrivals.length + districts.length <= 13,
        'Draws must scale with forms, not buildings',
      )
      assert.deepEqual(outline(plan, theme), first)
    },
  )

function setup(t, lit = true) {
  const engine = new NullEngine(),
    scene = new Scene(engine)
  scene.metadata = { lit }
  const original = globalThis.Worker
  let worker
  globalThis.Worker = class {
    constructor() {
      worker = this
    }
    postMessage(world) {
      this.world = world
    }
    terminate() {
      this.ended = true
    }
  }
  const theme = 'ice'
  const before = scene.materials.length
  const stage = distantPort(scene, { theme, port: true, seed: 42 })
  const plan = survey(theme)
  const batch = outline(plan, theme).terminal[0]
  const send = (n) => worker.onmessage({ data: Array(n).fill(batch) })
  let ready = false
  t.mock.method(Mesh.prototype, 'isReady', () => ready)
  t.mock.method(performance, 'now', () => 0)
  t.mock.method(engine, 'getDeltaTime', () => 25)
  function frame() {
    scene.onBeforeRenderObservable.notifyObservers(scene)
    scene.onAfterRenderObservable.notifyObservers(scene)
  }
  t.after(() => {
    if (original === undefined) delete globalThis.Worker
    else globalThis.Worker = original
    stage.dispose()
    scene.dispose()
    engine.dispose()
  })
  return {
    stage,
    plan,
    frame,
    worker,
    send,
    before,
    scene,
    allow: () => {
      ready = true
    },
  }
}

test('the terminal upgrades in bounded batches after compilation and leaves the surveyed belt standing', (t) => {
  const { stage, plan, frame, send, allow, scene, before, worker } = setup(t)
  assert(!stage.stands)
  stage.survey(plan)
  const initial = stage.root.getChildMeshes()
  assert(stage.stands && initial.length)
  assert(initial.every((m) => m.metadata.skipRadiance && m.isEnabled()))
  assert.equal(stage.root.position.y, plan.base)
  stage.survey(plan)
  assert.equal(stage.root.getChildMeshes().length, initial.length)
  send(39)
  assert.equal(stage.root.getChildMeshes().length, initial.length)
  frame()
  assert.equal(stage.root.getChildMeshes().length, initial.length + 16)
  const visible = () => stage.root.getChildMeshes().filter((m) => m.isEnabled())
  for (let i = 0; i < 4; i++) frame()
  assert.equal(visible().length, initial.length)
  allow()
  frame()
  assert.equal(visible().length, initial.length + 39)
  const early = initial[0].material,
    late = visible().find((m) => !initial.includes(m)).material
  assert(early._floats.lower > 0 && early._floats.lower < 1)
  assert.equal(early._floats.lower, late._floats.upper)
  stage.root.position.y -= 17
  for (let i = 0; i < 12; i++) frame()
  const { arrivals, districts } = outline(plan, 'ice')
  assert.equal(visible().length, arrivals.length + districts.length + 39)
  assert.equal(visible().filter((m) => m.material._floats.restore === 17).length, districts.length)
  assert.equal(late._floats.upper, 1)
  stage.dispose()
  assert(worker.ended)
  send(10)
  frame()
  assert.equal(scene.meshes.length, 0)
  assert.equal(scene.materials.length, before)
})

test('an early worker can win the race without a second central port appearing', (t) => {
  const { stage, plan, frame, send, allow } = setup(t, false)
  send(1)
  allow()
  frame()
  assert(stage.stands)
  stage.survey(plan)
  const { arrivals, districts } = outline(plan, 'ice')
  assert.equal(stage.root.getChildMeshes().length, arrivals.length + districts.length + 1)
})
test('a failed worker leaves the surveyed outline and disposal makes late messages inert', (t) => {
  const { stage, plan, frame, send, worker, scene } = setup(t)
  stage.survey(plan)
  worker.onerror()
  frame()
  assert(worker.ended && stage.stands)
  stage.dispose()
  stage.dispose()
  stage.survey(plan)
  send(50)
  frame()
  assert.equal(scene.meshes.length, 0)
})

test('a remote skyline follows its ground through recentering and releases its materials with that ground', (t) => {
  const engine = new NullEngine(),
    scene = new Scene(engine)
  t.after(() => {
    scene.dispose()
    engine.dispose()
  })
  scene.metadata = { lit: true }
  const oldMaterials = scene.materials.length
  const ground = new TransformNode('terrain', scene)
  const site = { world: { theme: 'ice' }, x: 10000, z: -3000, cos: 0.8, sin: 0.6 }
  const plan = survey('ice')
  const root = nearbyPort(ground, site, plan)
  assert.equal(root.parent, ground)
  assert.equal(root.rotation.y, -Math.atan2(0.6, 0.8))
  scene.onBeforeRenderObservable.notifyObservers(scene)
  assert(root.position.y < plan.base)
  ground.position.set(-site.x, 0, -site.z)
  scene.onBeforeRenderObservable.notifyObservers(scene)
  assert.equal(root.position.y, plan.base)
  assert(root.getChildMeshes().every((m) => !m.isPickable))
  ground.dispose()
  assert.equal(scene.meshes.length, 0)
  assert.equal(scene.materials.length, oldMaterials)
  scene.onBeforeRenderObservable.notifyObservers(scene)
})

test('a denied refinement worker cannot block the port survey', (t) => {
  const engine = new NullEngine(),
    scene = new Scene(engine),
    original = globalThis.Worker
  t.after(() => {
    if (original === undefined) delete globalThis.Worker
    else globalThis.Worker = original
    scene.dispose()
    engine.dispose()
  })
  globalThis.Worker = class {
    constructor() {
      throw new DOMException('policy', 'SecurityError')
    }
  }
  const stage = distantPort(scene, { theme: 'ice', seed: 17, port: true })
  stage.survey(survey('ice'))
  assert(stage.stands && stage.root.getChildMeshes().length)
  stage.dispose()
})
