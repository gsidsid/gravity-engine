import assert from 'node:assert/strict'
import test from 'node:test'
import { axisColumn, axisWidth, insetColumn, surveyAxis, below, chart, corner, height, slots, slotting, span, width } from './footing.ts'
import { cell, quads, surveyLevel } from './tile.ts'

const at = (map, x, z) =>
  map[(Math.floor(z / (cell * quads)) + span / 2) * span + Math.floor(x / (cell * quads)) + span / 2]

test('each place names the tile that is drawn there', () => {
  // One coarse tile west of the site, four fine ones and a gap to the east.
  const map = chart([
    { level: 1, x: -1, z: 0, slot: 7 },
    { level: 0, x: 0, z: 0, slot: 0 },
    { level: 0, x: 1, z: 0, slot: 639 },
    { level: 0, x: 0, z: 1, slot: 3 },
  ])
  assert.equal(at(map, -1, 1), 1 + 7 + 1024)
  assert.equal(at(map, -1023, 1023), 1 + 7 + 1024)
  assert.equal(at(map, 1, 1), 1)
  assert.equal(at(map, 513, 511), 640)
  assert.equal(at(map, 511, 513), 4)
  assert.equal(at(map, 513, 513), 0)
  assert.equal(at(map, -1025, 1), 0)
  // A tile without a place in the texture leaves the given height.
  assert.equal(at(chart([{ level: 0, x: 0, z: 0, slot: -1 }]), 1, 1), 0)
})

test('the four top tiles fill the whole ground and no slot meets another', () => {
  const top = [-1, 0].flatMap((x) => [-1, 0].map((z) => ({ level: 6, x, z, slot: 0 })))
  assert.ok(chart(top).every((v) => v === 1 + 6 * 1024))
  const seen = new Set()
  for (let s = 0; s < slots; s++) {
    const [x, y] = corner(s)
    assert.ok(x + quads < width && y + quads < below)
    seen.add(x + ':' + y)
  }
  assert.equal(seen.size, slots)
  assert.equal(height, below + span)
})

test('every drawn tile has a slot of its own, however many came before', () => {
  const held = slotting(5),
    tiles = Array.from({ length: 9 }, (_, i) => ({ i }))
  const drawn = (...list) => {
    const fresh = held.take(list.map((i) => tiles[i])).map((t) => t.i)
    const used = list.map((i) => held.of.get(tiles[i]))
    assert.ok(used.every((s) => s >= 0) && new Set(used).size === list.length)
    return fresh
  }
  assert.deepEqual(drawn(0, 1, 2), [0, 1, 2])
  assert.deepEqual(drawn(2, 3, 4), [3, 4])
  // 0 and 1 were drawn longest ago, so they make room and 2 stays.
  assert.deepEqual(drawn(5, 6), [5, 6])
  assert.deepEqual(drawn(2, 5, 6), [])
  held.release(tiles[2])
  assert.deepEqual(drawn(7, 5), [7])
  assert.deepEqual(drawn(8, 3, 4, 7, 5), [8])
})

test('port atlas slots extend through all four distant quadrants without wrapping across rows', () => {
  const level = surveyLevel(true), n = 2 << level
  const map = new Float32Array(n * n)
  const roots = [-1, 0].flatMap((x) => [-1, 0].map((z) => ({ level, x, z, slot: 2 * x + z + 3 })))
  chart(roots, map)
  for (const { x, z, slot } of roots) {
    const i = (x < 0 ? 0 : n - 1) + (z < 0 ? 0 : (n - 1) * n)
    assert.equal(map[i], 1 + slot + 1024 * level)
  }
  chart([{ level: 0, x: -256, z: 255, slot: 9 }], map)
  assert.equal(map[(n - 1) * n], 10)
  assert.equal(map.reduce((s, v) => s + v), 10)
})

test('one inverse survey table preserves the old lighting coordinates across the full moving chart', () => {
  assert.ok(axisColumn >= 2 << surveyLevel(true) && axisColumn + axisWidth <= insetColumn)
  assert.ok(slots >= Math.floor(160*1024*1024/((65**2+256)*48)))
  const axis = start => Float64Array.from({length:353}, (_,k) => {
    const i=k-176
    const far=Math.max(0,Math.abs(i)-40)
    return start + cell*(i + Math.sign(i)*Math.round((2568-176)*(far/136)**3))
  })
  const east=axis(12288), south=axis(-1536), table=surveyAxis(east,south)
  assert.ok(table && table.values.length<=axisWidth*span)
  assert.equal(table.extent,5136)
  assert.deepEqual(surveyAxis(axis(-131072),axis(131072)).values,table.values)
  for(const [line,origin] of [[east,table.x],[south,table.z]]){
    let i=0
    for(let k=-4;k<=table.extent*4+4;k++){
      // Includes skirt vertices, sub-cell grids and the clipped edges.
      const x=origin+(k+.125)*2
      while(i+2<line.length && line[i+1]<=x)i++
      const within=Math.max(0,Math.min(1,(x-line[i])/(line[i+1]-line[i])))
      const expected=(i+.5+within)/line.length
      const q=Math.max(0,Math.min(table.extent,(x-origin)/cell))
      const a=Math.floor(q)
      const actual=table.values[a]+(table.values[Math.ceil(q)]-table.values[a])*(q-a)
      assert.ok(Math.abs(expected-actual)<4e-8)
    }
  }
  // Explicit UVs remain available for an unaligned or asymmetric survey.
  south[128]++
  assert.equal(surveyAxis(east,south),undefined)
  assert.equal(surveyAxis(Float64Array.of(0,3,8)),undefined)
  assert.equal(surveyAxis(Float64Array.of(0,16,8)),undefined)
})
