import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { channels, sow, steps, strew } from '../src/sandbox/genesis/pasture.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { feet, crowns, shedders, nearbyTrees, habitat } = await import('../src/sandbox/genesis/lawn.ts')
hooks.deregister()

const stem = (x, z, kind, tall = 45) => [x, 0, z, tall, 0, 0, 0, kind]
const patch = (...stems) => ({ trees: Float32Array.from(stems.flat()) })
const full = woods => ({ feet: feet(woods), crowns: crowns(woods), shedders: shedders(woods) })

test('both sides of a survey seam retain neighbouring roots and the order of falling leaves after turns', () => {
  const woods = []
  const edges = Array.from({ length: 25 }, (_, i) => (i - 12) * 128)
  for (const x of edges) {
    for (const d of [-16, -15.99, -7.99, -.01, 0, .01, 7.99, 15.99, 16]) {
      const a = x + d, b = -x - d
      woods.push({ x: (Math.floor(a / 384) + .5) * 384, z: (Math.floor(b / 384) + .5) * 384,
        ...patch(stem(a, b, 9), stem(a, b, 1), stem(a, b, 8, 3), stem(a, b, 12, 2.99)) })
    }
    // Patches with no centre still use their individual stem positions.
    woods.push(patch(stem(x - 15.99, -x, 3), stem(x, -x + 15.99, 2), stem(x, -x, 15)))
  }
  const actual = nearbyTrees(woods), expected = full(woods)
  for (const edge of [...edges, ...edges.toReversed()]) {
    for (const x of [edge - .001, edge, edge + .001])
      for (const z of [-edge - .001, -edge, -edge + .001]) {
        assert.equal(actual.feet(x, z), expected.feet(x, z))
        assert.equal(actual.crowns(x, z), expected.crowns(x, z))
        assert.deepEqual(actual.shedders(x, z), expected.shedders(x, z))
      }
  }
  assert.ok(actual.shedders(0, 0).length >= 10)
})

test('a distant stem in the same patch needs no species lookup until its square is queried', () => {
  const { trees } = patch(stem(353, 355, 1))
  let speciesReads = 0
  const sites = new Proxy(trees, {
    get(target, key) {
      if (key === '7') speciesReads++
      return target[key]
    },
  })
  const area = nearbyTrees([{ x: 192, z: 192, trees: sites }])
  assert.equal(area.feet(0, 0), 0)
  assert.equal(area.crowns(0, 0), 0)
  assert.deepEqual(area.shedders(0, 0), [])
  assert.equal(speciesReads, 0)
  assert.equal(area.feet(353, 355), 1)
  assert.ok(area.crowns(353, 355) > 0)
  assert.deepEqual(area.shedders(353, 355), [1, 1])
})

test('the habitat, growing blades and litter match a complete tree lookup across a patch corner', () => {
  const woods = [patch(stem(-1, 0, 1), stem(0, -1, 2), stem(15, 1, 9), stem(-17, 1, 0))]
  const axis = new Float64Array([-256, 256])
  const data = { theme: 'meadow', seed: 26, axis,
    vertices: Float32Array.from(Array(4).fill([0, .47, .03, 288]).flat()) }
  function plants({ feet, crowns, shedders }) {
    const field = habitat(data, new Float32Array(16).fill(.48), () => 0, feet, crowns)
    const ground = new Float32Array((steps + 1) ** 2 * channels)
    for (let j = 0; j <= steps; j++) for (let i = 0; i <= steps; i++)
      field(i - steps, j, ground, (j * (steps + 1) + i) * channels)
    const p = { id: 3, i: -1, j: 0, world: 2026, ground }
    return [ground, sow({ ...p, level: 0 }), strew({ ...p, trees: shedders(-2, 2) })]
  }
  const actual = plants(nearbyTrees(woods))
  assert.ok(actual[1].blades.byteLength && actual[2].mesh.byteLength)
  assert.deepEqual(actual, plants(full(woods)))
})
