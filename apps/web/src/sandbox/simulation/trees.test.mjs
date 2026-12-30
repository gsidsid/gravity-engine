import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { row, stood, treeRows, treesNear, treesOf } from './trees.ts'

test('a survey handoff packs collision crowns in planting order, with no tail for smaller plants', () => {
  const patches = [
    { trees: Float32Array.of(2, 8, 3, 1.999, 0, 0, .5, 1, 4, 9, 6, 2, 0, 0, .2, 0) },
    { trees: new Float32Array() },
    { trees: Float32Array.of(-5, 1, 99, 17.5, 0, 0, .7, 1, 8, 2, 0, NaN, 0, 0, .1, 1) },
  ]
  const list = treesOf(patches, [.3, .7])
  assert.equal(list.buffer.byteLength, 2 * row * 4)
  assert.deepEqual(list, Float32Array.of(4, 6, .6, 11, 0, 2, .2, -5, 99, 12.25, 18.5, 1, 17.5, .7))
  assert.deepEqual(treesNear(list, 5, 6, 10), list.slice(0, 4))
  assert.deepEqual(treesOf([], []), new Float32Array())
})

test('tree queries preserve original offsets, order and strict edges across runs and replacement surveys', () => {
  const list = new Float32Array(1025 * row)
  for (let i = 0; i < 1025; i++)
    list.set([320 * ((i >> 8) - 2) + i % 61, -(i % 31), 2, 50, 1, 18, i], i * row)
  for (const [i, x, z] of [[0,-64,-64],[255,-128,-64],[256,-64,0],[511,-64,-128],[512,0,-64],[1024,-1,-1]]) {
    list[i * row] = x
    list[i * row + 1] = z
  }
  const copy = list.slice()
  const other = list.slice().fill(1024, 0, 2)
  for (const source of [list, other, list, list.subarray(row), new Float32Array()]) {
    for (const [x,z,r] of [[-64,-64,64],[0,0,0],[640,-12,440],[-311,15,64],[1024,1024,1],[0,0,2048]]) {
      const reference = []
      for (let k = 0; k < source.length; k += row)
        if (Math.abs(source[k] - x) < r && Math.abs(source[k + 1] - z) < r) reference.push(k)
      assert.deepEqual(treeRows(source, x, z, r), reference)
      assert.deepEqual(treeRows(source, x, z, r, k => k % 2 === 0), reference.filter(k => k % 2 === 0))
    }
  }
  // Compare to filtering the entire snapshot first, including an exact
  // damage boundary and a felled tree in the final, incomplete run.
  for (const down of [[], [{at:[-.91,-1]}], [{at:[.1,-64]},{at:[-64,-64]}]]) {
    const expected = []
    for (let k = 0; k < list.length; k += row) {
      if (down.some(f => stood(f, list[k], list[k + 1]))) continue
      if (Math.abs(list[k]) < 440 && Math.abs(list[k + 1]) < 440) expected.push(...list.subarray(k, k + 4))
    }
    assert.deepEqual(treesNear(list, 0, 0, 440, down), Float32Array.from(expected))
  }
  assert.deepEqual(list, copy)
})

test('the collision packet and returned damage use original row offsets, including after a tree falls', async t => {
  const stub = `export const rubble_plan=()=>{},solid_rocks=()=>[],bump=()=>{},
    bump_nearby=(_,stems)=>globalThis.hitTrees(stems)`
  const hooks = registerHooks({
    resolve(name, context, next) {
      if (context.parentURL?.endsWith('/simulation/solid.ts') && name === '../../pkg/gravity.js')
        return {shortCircuit:true, url:'data:text/javascript,' + encodeURIComponent(stub)}
      return next(name, context)
    },
  })
  t.after(() => { hooks.deregister(); delete globalThis.hitTrees })
  const { collide } = await import('./solid.ts')
  const world = {theme:'alpine', seed:2026, port:false}
  const list = new Float32Array(513 * row).fill(1000)
  for (const [i, x] of [[255,4],[256,-5],[512,0]]) list.set([x,2,4,18,0,16,.42], i * row)
  const ids = []
  globalThis.hitTrees = stems => {
    const order = new Set()
    for (let i = 0; i < stems.length; i += 4 + 4 * stems[i + 3]) order.add(stems[i])
    ids.push([...order])
    return JSON.stringify({hits:[], felled:[{id:stems[0], way:[1,0], speed_m_s:5}]})
  }
  const hit = felled => collide({
    world, trees:{world,list}, felled, over_m:30, reach_m:7,
    from:{position_m:[6371030,0,0],time_s:0}, to:{position_m:[6371030,0,0],time_s:.001},
    pose:{}, turned:{}, parts:'[]',
  })
  const first = hit([])
  assert.deepEqual(first.felled[0].at, [4,2])
  assert.deepEqual(hit(first.felled).felled[0].at, [-5,2])
  assert.deepEqual(ids, [[255*row,256*row,512*row],[256*row,512*row]])
})
