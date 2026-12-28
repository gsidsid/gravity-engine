import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { grown, natives, spread } from '../src/sandbox/genesis/natives.ts'
import { ahead, frameEdges, glance, groups, order, passage, reedSpan, shrubSpan } from '../src/sandbox/genesis/order.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { woods } = await import('../src/sandbox/genesis/woods.ts')
const { crowns } = await import('../src/sandbox/genesis/farview.ts')
const { cards } = await import('../src/sandbox/light/growth.ts')
const foliage = await import('../src/sandbox/land/foliage.ts')
hooks.deregister()

test('the assembled canopy still clips layer zero at the distance used by the sorter', () => {
  const { vertexSource } = crowns(cards(foliage))
  const shader = vertexSource.replace(/\s/g, '')
  assert.ok(shader.includes('texelFetch(records,'))
  const start = shader.indexOf('if(layer<.5&&tag.y>0.)')
  const clip = shader.slice(start, start + 180)
  assert.match(clip, /edge=tag\.y\*16\.;/)
  assert.ok(clip.includes('cardCover.y*=1.-smoothstep(edge-320.,edge,range);'))
  assert.ok(clip.includes('if(cardCover.y<=0.){gl_Position=vec4(2.,2.,2.,1.);return;'))
  // Even the largest possible age and variation from heightOf leave the
  // existing shrub species in the original width range.
  for (let i = grown; i < natives.length; i++) if (!natives[i].tree) {
    const h = natives[i].genome.height_m * 1.1 * 1.12
    assert.ok(shrubSpan(h, spread[i]) > 0 && shrubSpan(h, spread[i]) < reedSpan(1))
  }
})

test('the entire reed fade and the pending camera motion fit inside each encoded radius', () => {
  assert.equal(reedSpan(0), 0)
  assert.equal(shrubSpan(30, .5), 0)
  const eye = { x: 0, y: 0, z: 0, gaze: { x: 0, y: 0, z: 1 }, cone: .8 }
  for (const travel of [ahead, 124]) {
    const trees = [], spans = [], wanted = []
    for (let tag = 1; tag < 256; tag++) {
      const edge = 16 * tag
      for (const delta of [-.1, 0, 1, 50]) {
        if (delta <= 1) wanted.push(spans.length)
        trees.push(0, 0, edge + travel + delta, 1.6)
        spans.push(reedSpan(tag))
      }
    }
    const roots = Float32Array.from(trees), codes = Uint8Array.from(spans)
    for (const pixel of [.03, .001, .000001]) {
      const kept = order(roots, { ...eye, travel, pixel }, 5000, codes)
      assert.deepEqual([...kept].sort((a, b) => a - b), wanted)
    }
    assert.equal(order(roots, eye, 5000, codes).length, spans.length)
  }
})

test('ordered and immediate views omit only fully clipped reeds after zoom, roll and acceleration', () => {
  const patches = [], first = [], roots = [], tags = []
  for (let i = -9; i < 9; i++) for (let j = -9; j < 9; j++) {
    const x = 384 * i, z = 384 * j
    first.push(tags.length)
    for (let k = 0; k < 32; k++) {
      // Untagged trees and reeds share the same stand as the clipped ranks.
      const tag = k < 2 ? 0 : 72 + (tags.length * 13) % 169
      tags.push(tag)
      roots.push(x + (k * 71) % 384, k * 8, z + (k * 97) % 384, k ? 1 : 21)
    }
    patches.push({ x: x + 192, z: z + 192, yMin: 0, yMax: 256, trees: { length: 32 * 8 } })
  }
  const positions = Float32Array.from(roots), codes = Uint8Array.from(tags, reedSpan), bounds = groups(positions)
  let rejected = 0
  function compare(from, to, eye) {
    let i = 0
    for (const id of from) {
      if (id === to[i]) { i++; continue }
      const x = positions[id * 4] - eye.x, z = positions[id * 4 + 2] - eye.z
      assert.ok(tags[id] && Math.hypot(x, z) > tags[id] * 16 + (eye.travel ?? ahead))
      rejected++
    }
    assert.equal(i, to.length)
  }
  for (let k = 0; k < 64; k++) {
    const roll = k * .37, yaw = k * .72, pitch = k * .23
    const gaze = { x: Math.cos(pitch) * Math.sin(yaw), y: Math.sin(pitch), z: Math.cos(pitch) * Math.cos(yaw) }
    const right = [Math.cos(yaw), 0, -Math.sin(yaw)]
    const up = [-Math.sin(pitch) * Math.sin(yaw), Math.cos(pitch), -Math.sin(pitch) * Math.cos(yaw)]
    const fov = [.18, .8, 1.5][k % 3], zoom = 1 / Math.tan(fov / 2)
    const m = Object.values(gaze).flatMap((g, i) => [
      zoom * .56 * (Math.cos(roll) * right[i] + Math.sin(roll) * up[i]),
      zoom * (Math.cos(roll) * up[i] - Math.sin(roll) * right[i]), 0, g,
    ])
    const pixel = 2 / (zoom * [240, 1080, 2160, 4320][k % 4] * (1 + k % 3))
    const eye = { x: k * 17 - 310, y: (k % 7) * 220, z: 410 - k * 7, gaze, pixel, cone: fov,
      edges: k % 5 ? frameEdges(m) : undefined }
    const view = passage(eye, { ...eye, x: eye.x - [2, 45, 176, 191][k % 4] })
    compare(order(positions, view, 3900, undefined, bounds), order(positions, view, 3900, codes, bounds), view)
    function preview(spans) {
      const list = new Float32Array(tags.length)
      return list.subarray(0, glance(patches, first, view, 3900, list, spans))
    }
    compare(preview(), preview(codes), view)
  }
  assert.ok(rejected > 1000)
})

test('a stale worker reply cannot undo a close approach or a turn while the new order is pending', t => {
  const engine = new NullEngine(), scene = new Scene(engine), canopy = new Mesh('Canopy', scene)
  engine.createRawTexture2DArray = (data, w, h, layers, ...options) => engine.createRawTexture(data, w, h, ...options)
  const previous = globalThis.Worker, requests = []
  let sorter, records
  globalThis.Worker = class {
    constructor(url) { if (url.pathname.endsWith('/order.worker.ts')) sorter = this }
    postMessage(job) {
      if (this !== sorter) return
      if (job.trees) records = job
      if (job.eye) requests.push(job.eye)
    }
    terminate() {}
  }
  t.after(() => {
    scene.dispose()
    engine.dispose()
    if (previous === undefined) delete globalThis.Worker
    else globalThis.Worker = previous
  })
  const patches = [1728, -1728].map(z => ({
    x: 192, z, yMin: 0, yMax: 3, bank: Uint8Array.of(72, 0),
    trees: Float32Array.of(0, 0, z, 1.5, 0, 1, .48, 7, 1, 0, z, 1.5, .2, .5, .91, 7),
  }))
  const mat = { setTexture() { return this } }
  const view = woods(scene, patches, canopy, mat, () => mat, 4101)
  const move = (z, facing) => view.update(0, 0, z, { x: 0, y: 0, z: facing }, .65)
  const reply = () => {
    const data = order(records.trees, requests.shift(), records.far, records.spans)
    sorter.onmessage({ data })
    return data.length
  }
  move(0, 1)
  assert.equal(canopy.forcedInstanceCount, 1)
  move(750, 1)
  assert.equal(canopy.forcedInstanceCount, 2)
  assert.equal(reply(), 1)
  assert.equal(canopy.forcedInstanceCount, 2)
  move(750, -1)
  assert.equal(canopy.forcedInstanceCount, 1)
  assert.equal(reply(), 2)
  assert.equal(canopy.forcedInstanceCount, 1)
  move(-750, -1)
  assert.equal(reply(), 1)
  assert.equal(canopy.forcedInstanceCount, 2)
  assert.equal(reply(), 2)
  view.dispose()
})
