import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { initSync, landscape } from '../src/pkg/gravity.js'
import { contactFaces } from '../src/sandbox/land/contactFaces.ts'
import { refine } from '../src/sandbox/land/detail.ts'
import { grid } from '../src/sandbox/land/field.ts'
import { groundOf } from '../src/sandbox/land/groundwork.ts'
import { goTo } from '../src/sandbox/simulation/body.ts'
import { unpack } from '../src/sandbox/simulation/survey.ts'

// Exercise the actual binder and handoff on the NullEngine. Expose their
// private state only to this test and supply the live coastal depth path.
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name)) name += '.ts'
    }
    if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
    return next(name, context)
  },
  load(url, context, next) {
    if (url.endsWith('/sandbox/light/pipeline.ts'))
      return { format: 'module', shortCircuit: true, source: 'export const pipelineOf = s => s.metadata?.light' }
    if (url.endsWith('/sandbox/land/index.ts')) {
      const source = readFileSync(new URL(url), 'utf8').replace('function setDetail(',
        'inspect = () => ({ moving, faces, fine, patch })\n  function setDetail(')
      return { format: 'module-typescript', shortCircuit: true, source: 'import.meta.env = {DEV:false}\nexport let inspect\n' + source }
    }
    return next(url, context)
  },
})
const world = await import('../src/sandbox/land/index.ts').finally(() => hooks.deregister())

// Keep the steep island surveys and real heights from contact-faces.
// Use nonempty constant covers so the ordinary empty-buffer path cannot
// mask a missed update when the rim borrows some of the vertex slots.
function cover(packet) {
  const count = packet.vertices.length / 4
  packet.biomes = new Float32Array(8 * count)
  packet.soils = new Uint8Array(12 * count)
  for (let i = 0; i < count; i++) {
    packet.biomes.set([.125, 0, 0, 0, 0, .125, 0, .0625], 8 * i)
    packet.soils.set([44, 52, 77, 255, 0, 0, 180, 200, 1, 23, 0, 0], 12 * i)
  }
  return packet
}

const bytes = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength)
const flags = value => ({ pasture: value, arid: value, earth: value, burnt: value })

test('borrowing the contact rim revokes every shortcut until a fresh uncut packet', t => {
  initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
  const site = { theme: 'meadow', seed: 2026, port: false, place: [-800000, 1880000], globe: true }
  goTo(site)
  const key = JSON.stringify(site)
  const data = groundOf(site, cover(unpack(landscape(key, false, 0, 0))), [0, 0])
  const a = cover(unpack(landscape(key, true, -2736, -384)))
  const b = cover(unpack(landscape(key, true, -3108, -436)))
  const geometry = grid(data)

  const engine = new NullEngine(), scene = new Scene(engine)
  scene.metadata = { light: { frame: { weather: { rain: 0 } } } }
  engine.updateTextureData = () => {}
  engine.createRawTexture2DArray = (pixels, w, h, layers, ...args) => engine.createRawTexture(pixels, w, h, ...args)
  const pixels = new Uint8Array(16)
  const paint = { skin: pixels, crags: pixels, veins: pixels, gravel: pixels, roof: pixels, climates: pixels }
  const land = world.createLand(scene, data, () => {}, undefined, undefined, undefined, { geometry, paint })
  t.after(() => { land.dispose(); scene.dispose(); engine.dispose() })
  const { moving, patch } = world.inspect()
  const tiles = land.terrain.tiles, around = () => 19
  let settled = false
  const heights = new Float32Array(65 * 65).fill(12)
  const tile = { heights, drawn: { heights } }
  t.mock.method(tiles, 'fine', () => true)
  t.mock.method(tiles, 'finestVisible', () => settled ? tile : undefined)
  t.mock.method(tiles, 'contactSampler', () => around)
  const uploaded = [], refresh = patch.updateIndices.bind(patch)
  t.mock.method(patch, 'updateIndices', (indices, offset, gpuOnly) => {
    assert.ok(indices === patch.getIndices() && offset === 0 && gpuOnly === true)
    uploaded.push(indices.slice())
    return refresh(indices, offset, gpuOnly)
  })
  land.setDetail(a, 1)
  const indices = patch.getIndices()
  const writes = ['pasture', 'arid', 'earth', 'burnt'].map(kind => t.mock.method(patch.getVertexBuffer(kind), 'update'))
  function check(packet, cut, count) {
    const { fine, faces } = world.inspect()
    assert.equal(!!faces?.active, cut)
    assert.ok(fine.indices === indices && patch.getIndices() === indices)
    assert.equal(uploaded.length, count)
    if (count) assert.ok(bytes(uploaded.at(-1)).equals(bytes(indices)))
    // The original path blended normals and heights, then restored the
    // full-resolution Y coordinate before binding the moving mesh.
    const cold = refine(data, geometry, packet, around)
    for (let k = 0; k < cold.heights.length; k++) cold.position[3 * k + 1] = packet.vertices[4 * k]
    if (cut) assert.equal(contactFaces().write(cold, data.sea), true)
    for (const [name, field] of Object.entries(cold))
      if (ArrayBuffer.isView(field)) assert.ok(bytes(field).equals(bytes(fine[name])), name + ' differs from a fresh grid')
    assert.equal(fine.position[1], packet.vertices[0])
    assert.equal(fine.heights[0], 19)
  }

  land.setDetail({ ...a }, 1)
  check(a, false, 0)
  assert.deepEqual(moving.keep, flags(true))
  for (const write of writes) assert.equal(write.mock.callCount(), 0)
  settled = true
  land.setDetail({ ...a }, 1)
  check(a, true, 1)
  assert.deepEqual(moving.keep, flags(false))
  land.setDetail(b, 1)
  check(b, true, 2)
  assert.deepEqual(moving.keep, flags(false))
  settled = false
  land.setDetail(b, 1) // Same packet. A turn lost the tiles supporting the rim.
  check(b, false, 3)
  for (const write of writes) assert.equal(write.mock.callCount(), 3)

  land.setDetail({ ...b }, 1)
  check(b, false, 3)
  assert.deepEqual(moving.keep, flags(false), 'the cut also invalidated the next refill certificate')
  land.setDetail({ ...b }, 1)
  assert.deepEqual(moving.keep, flags(true))
  settled = true
  land.setDetail(a, 1)
  check(a, true, 4)
  // A reused slot has a different value while the first tuple still agrees.
  for (const field of ['mineral', 'grass', 'earth', 'burnt']) world.inspect().fine[field][4] = .5
  settled = false
  land.setDetail(b, 1)
  check(b, false, 5)
  assert.deepEqual(moving.keep, flags(false))
  for (const write of writes) assert.equal(write.mock.callCount(), 6)
})
