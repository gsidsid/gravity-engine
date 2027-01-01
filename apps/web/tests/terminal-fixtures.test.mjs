import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { initSync } from '../src/pkg/gravity.js'
import { finish } from '../src/sandbox/view/slices.ts'

initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
let loadingWorker = true
const hooks = registerHooks({
  resolve(name, context, next) {
    if (loadingWorker && name.startsWith('@babylonjs/')) assert.fail('Renderer in drawing worker: ' + name)
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name))
        name += existsSync(new URL(name + '.ts', context.parentURL)) ? '.ts' : '/index.ts'
    }
    return next(name, context)
  },
})
const previous = globalThis.self
const worker = globalThis.self = {}
try { await import('../src/sandbox/view/streetModels.worker.ts') } finally {
  if (previous === undefined) delete globalThis.self
  else globalThis.self = previous
  loadingWorker = false
}
const { Works } = await import('../src/sandbox/port/kit.ts')
const { prepareWorks } = await import('../src/sandbox/port/prepared.ts')
const { installWorks } = await import('../src/sandbox/port/upload.ts')
const { drawSection } = await import('../src/sandbox/urban/admiralty/drawing.ts')
const { surveyFixtures } = await import('../src/sandbox/urban/fixtures.ts')
const { nearLights, sources } = await import('../src/sandbox/urban/illuminance.ts')
const { shopfronts } = await import('../src/sandbox/citykit/nightfall/shopfront.ts')
const { glaze } = await import('../src/sandbox/light/glass.ts')
const { bufferBytes } = await import('../src/sandbox/citykit/layers/residency.ts')
const { adPane } = await import('../src/sandbox/citykit/companies/aperture.ts')
const { buildingWorks } = await import('../src/sandbox/citykit/fabric/surfaces.ts')
const { metal } = await import('../src/sandbox/port/metalwork.ts')
const { EMBER } = await import('../src/sandbox/light/embers.ts')
hooks.deregister()

const { NullEngine } = await import('@babylonjs/core/Engines/nullEngine.js')
const { Scene } = await import('@babylonjs/core/scene.js')
const { StandardMaterial } = await import('@babylonjs/core/Materials/standardMaterial.js')
const { TransformNode } = await import('@babylonjs/core/Meshes/transformNode.js')

function workshop(t) {
  const engine = new NullEngine(), scene = new Scene(engine)
  t.after(() => { scene.dispose(); engine.dispose() })
  const material = new StandardMaterial('port', scene), root = new TransformNode('yard', scene)
  return (part, name) => installWorks(part, material, root, name)
}

function draw(order) {
  let received
  globalThis.self = worker
  worker.postMessage = (payload, { transfer }) => {
    const part = payload.part ?? payload
    const streams = [...Object.values(part.data), ...Object.values(part.data.light ?? {}),
      part.panel, part.fixtures?.rows, part.glazing?.edges, part.glazing?.rises].filter(ArrayBuffer.isView)
    assert.equal(transfer.length, streams.length)
    for (const stream of streams) assert.ok(transfer.includes(stream.buffer))
    received = structuredClone(payload, { transfer })
    for (const buffer of transfer) assert.equal(buffer.byteLength, 0)
  }
  try { worker.onmessage({ data: order }) } finally {
    if (previous === undefined) delete globalThis.self
    else globalThis.self = previous
    delete worker.postMessage
  }
  return received
}

for (const [section, level] of [['apron', 1], ['command', 1], ['apron', 2]]) {
  test('live ' + section + '/' + level + ' transfers the exact installed lights, windows and bounds', t => {
    const install = workshop(t)
    const order = { section, level, theme: 'alpine', rise: 173 }
    const name = 'Urban • Terminal ' + section + '/' + level
    const part = draw(order)
    const mesh = install(part, name)
    const { edges, rises, faces } = part.glazing
    if (section === 'command') assert(faces.length > 0)
    if (section === 'apron' && level === 1) assert.equal(faces.length, 0)
    // The very first material read must be a cache hit, including an
    // empty apron. The worker buffers themselves back context recovery.
    assert.equal(mesh.isVerticesDataPresent('pane'), !!edges)
    assert.equal(mesh.isVerticesDataPresent('paneRise'), !!rises)
    assert.equal(glaze(mesh), faces)
    const extra = bufferBytes(part) - bufferBytes({ ...part, glazing: undefined })
    assert.equal(extra, (edges?.byteLength ?? 0) + (rises?.byteLength ?? 0))
    if (edges) {
      assert.equal(mesh.getVerticesData('pane'), edges)
      assert.equal(mesh.getVerticesData('paneRise'), rises)
    }
    const actual = sources(mesh, part.lamps, shopfronts(glaze), part.fixtures)
    assert.ok(actual instanceof Float32Array)
    assert.strictEqual(actual, part.fixtures.rows, 'use the transferred buffer directly')
    assert.ok(part.lamps.length && actual.length > EMBER * part.lamps.length, 'panels plus authored lamps')

    // Draw again without a worker. Babylon computes the ordinary bounds
    // from installed vertices and the fallback reads its own mesh streams.
    const g = new Works()
    finish(drawSection(g, order))
    const local = finish(prepareWorks(g))
    const fallback = install(local, name)
    const expected = sources(fallback, local.lamps, shopfronts(glaze))
    assert.ok(Buffer.from(actual.buffer).equals(Buffer.from(expected.buffer)))
    assert.deepEqual(faces, glaze(fallback))
    for (const kind of ['pane', 'paneRise', 'profilePane'])
      assert.deepEqual(mesh.getVerticesData(kind), fallback.getVerticesData(kind), kind)
    const { minimum, maximum } = fallback.getBoundingInfo().boundingBox
    assert.deepEqual(part.localBounds, [...minimum.asArray(), ...maximum.asArray()])
    const box = mesh.getBoundingInfo().boundingBox
    assert.deepEqual([...box.minimum.asArray(), ...box.maximum.asArray()], part.localBounds)
  })
}

test('startup stock and level-zero profiles do not pay for live surveys', () => {
  const design = { section: 'command', theme: 'ice' }
  const stock = draw({ id: 0, design, limit: 96 * 1024 * 1024 })
  assert.equal(stock.id, 0)
  const profile = draw({ ...design, level: 0, rise: 0 })
  assert.equal('fixtures' in stock.part, false)
  assert.equal('localBounds' in stock.part, false)
  assert.equal('glazing' in stock.part, false)
  assert.deepEqual(profile, stock.part)
})

test('display registration follows the final sign rows, even on a shop with no fixed lamps', t => {
  const install = workshop(t)
  for (const signs of [false, true]) {
    const works = new Works()
    const building = buildingWorks(works, 'alpine')
    building.g.face([[600, 4, 2], [609, 4, 2], [609, 1, 2], [600, 1, 2]], metal.glass(), [0, 0, 1])
    if (signs) {
      works.lamp([608, 4, 2])
      adPane(works, 0, [604, 5, 2], [1, 0, 0], [0, 0, 1], 3, 1)
    }
    const part = finish(prepareWorks(works))
    const mesh = install(part, 'Urban • shopfront')
    const survey = surveyFixtures(part.data, part.panel, part.lamps)
    assert.equal(survey.display, true)
    const sills = shopfronts(glaze)
    const expected = sources(mesh, part.lamps, sills)
    const rows = sources(mesh, part.lamps, sills, survey)
    assert.deepEqual(rows, expected)
    assert.equal(rows.length, signs ? 2 * EMBER : 0)
    assert.equal(typeof sills.lookup(rows), 'function')
    assert.equal(typeof sills.lookup(expected), 'function')
    if (signs) {
      assert.equal(rows[0], 608)
      assert.equal(rows[EMBER], 604)
      assert.equal(survey.rows.length, EMBER)
    } else {
      assert.equal(sources(mesh, [], undefined, survey), undefined)
      const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
      assert.ok(nearLights(0, 0, { x: 606, y: 2, z: 2 }, rows, identity))
    }
  }
})
