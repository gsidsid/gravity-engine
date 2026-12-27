import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { pieceName } from '../simulation/pieces.ts'
import { unpack } from '../simulation/survey.ts'
import { surveyReach, coverage, spacing, decode, coarsened, quads, stepped } from './tile.ts'
import { nearby, supported } from './nearby.ts'
import { grain, look, adopt, seen } from '../view/detail.ts'

test('the physical lens chooses the two closest meshes within a bounded footprint', (t) => {
  const saved = seen()
  t.after(() => adopt(saved))
  look(0.8, 180)
  const small = nearby(grain())
  look(0.8, 360)
  const normal = nearby(grain())
  assert.equal(normal.four, 2 * small.four)
  assert.equal(normal.two, small.four)
  look(0.8, 720)
  assert.deepEqual(nearby(grain()), { four: 512, two: 256 })
  look(0.12, 4320)
  const zoom = nearby(grain())
  assert.equal(zoom.four, 512)
  assert.equal(zoom.two, 256)
  for (const port of [false, true]) {
    const end = surveyReach(port) / (spacing(0) * quads)
    assert.ok(supported(0, end - 2, 0, port))
    assert.equal(supported(0, 0, -end, port), !port)
    assert.equal(supported(0, end, 0, port), false)
  }
})

test('a 2 m family west of the chart origin respects its nearest coarser neighbour', () => {
  const children = (level, x, z) =>
    Array.from({ length: 4 }, (_, i) => ({level, x: 2*x + (i&1), z: 2*z + (i>>1)}))
  const fine = children(-2, -1, -1)
  const near = children(-1, -1, -1).slice(0, 3)
  const east = {level: 0, x: 0, z: -1}
  const tiles = [east, ...near, ...fine]
  const {at} = coverage(tiles, 8)
  for (const n of tiles) {
    const s = 2 ** n.level
    assert.equal(at(n.x*s, n.z*s), n)
    assert.equal(at(n.x*s + s*.5, n.z*s + s*.5), n)
  }
  assert.equal(at(0, 0), undefined)
  const parent = {level: -1, x: -1, z: -1}
  const out = stepped(tiles, (level,x,z) => {
    assert.deepEqual({level,x,z}, parent)
    return parent
  }, 8)
  assert.deepEqual(new Set(out), new Set([east, ...near, parent]))
})

const wasm = new URL('../../pkg/gravity_bg.wasm', import.meta.url)
test('cached 4 m and 2 m packets coincide with the high resolution ship window', {
  skip: !existsSync(wasm) && 'build the browser worker first',
}, async () => {
  const { ground_tile, initSync, landscape } = await import('../../pkg/gravity.js')
  initSync({ module: readFileSync(wasm) })
  const world = {theme: 'badlands', seed:39, port:false}
  const key = JSON.stringify(world)
  const patch = unpack(landscape(key, true, -64, 64))
  const names = new Set()
  let levelZero
  for (const level of [0, -1, -2]) {
    const tile = { level, x: -1, z: 0 }
    names.add(pieceName(world, 'tile', level, -1, 0))
    const packet = ground_tile(key, level, -1, 0)
    const data = decode(packet, tile, () => 0)
    const cached = structuredClone(data)
    assert.deepEqual(cached, data)
    if (!level) {
      levelZero = packet
      continue
    }
    assert.equal(packet.length, levelZero.length)
    assert.equal(coarsened(tile, cached).farState[3], 8 - level)
    let count = 0
    const d = spacing(level)
    const offset = quads * d
    for (const [i,x] of patch.east.entries()) for (const [j,z] of patch.south.entries()) {
      if (x % d || z % d || x < -offset || x > 0 || z < 0 || z > offset) continue
      const point = 3 * ((z / d) * (quads + 1) + (x + offset) / d)
      assert.equal(cached.position[point], x)
      assert.equal(cached.position[point + 2], z)
      assert.equal(cached.position[point + 1], patch.vertices[4 * (i + j * patch.east.length)])
      count++
    }
    assert.ok(count > 1000)
  }
  assert.equal(names.size, 3)
  assert.deepEqual(ground_tile(key, 0, -1, 0), levelZero)
  assert.throws(() => ground_tile(key, -3, 0, 0))
})
