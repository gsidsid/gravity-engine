import assert from 'node:assert/strict'
import test from 'node:test'
import {
  bladeBytes,
  block,
  channels,
  levels,
  ringEnd,
  rings,
  shareAt,
  sow,
  sowFar,
  steps,
  strew,
  survey,
  texels,
  thinning,
  vertexBytes,
} from './pasture.ts'

const ground = ({ sere = 0, ...over } = {}) => {
  const at = {
    height: 0,
    moist: 0.6,
    light: 1,
    soil: 0.7,
    stone: 0.05,
    shed: 0,
    worn: 0,
    frozen: 0,
    kelvin: 288,
    sand: 0.2,
    clay: 0.35,
    ...over,
  }
  const one = [...Object.values(at), 0.13, 0.09, 0.055, sere]
  assert.equal(one.length, channels)
  return Float32Array.from({ length: (steps + 1) ** 2 * channels }, (_, k) => one[k % channels])
}
const order = (over = {}) => ({ id: 1, world: 26, i: 3, j: -2, level: 2, ground: ground(), ...over })
const bytes = (b) => Buffer.from(b)

test('a plot is the same whatever was sown before it', () => {
  const a = sow(order())
  sow(order({ i: 9, j: 4 }))
  sow(order({ world: 7 }))
  const b = sow(order())
  assert.ok(a.count > 1000)
  assert.deepEqual(bytes(a.blades), bytes(b.blades))
  assert.notDeepEqual(bytes(a.blades), bytes(sow(order({ i: 4 })).blades))
})

test('blades leave from the end of the list, and no nearer than a plot was sown for', () => {
  for (const level of [1, 2, 3]) {
    const p = sow(order({ level }))
    const u8 = new Uint8Array(p.blades)
    assert.equal(u8.length, p.count * bladeBytes)
    assert.equal(p.ranks[0], 0)
    assert.equal(p.ranks[32], p.count)
    let last = 0
    for (let i = 0; i < p.count; i++) {
      const rank = u8[i * bladeBytes + 12]
      assert.ok(rank >= last)
      last = rank
    }
    // Half the share is about half of the blades.
    assert.ok(Math.abs(p.ranks[16] / p.count - 0.5) < 0.12, `${level}: ${p.ranks[16] / p.count}`)
  }
})

test('a coarser plot keeps blades that a finer one has', () => {
  const places = (p, share) => {
    const u16 = new Uint16Array(p.blades),
      u8 = new Uint8Array(p.blades),
      out = new Set()
    for (let i = 0; i < p.count; i++)
      if (u8[i * bladeBytes + 12] / 255 < share) out.add(u16[i * 8] + ' ' + u16[i * 8 + 1])
    return out
  }
  // Both read what grows here in squares of one size, so they agree.
  const near = places(sow(order({ level: 2 })), 1),
    far = places(sow(order({ level: 3 })), 1)
  let both = 0
  for (const p of far) if (near.has(p)) both++
  assert.ok(both / far.size > 0.99, String(both / far.size))
})

test('nothing grows on paved, frozen or dry ground', () => {
  for (const over of [{ soil: 0 }, { frozen: 1, kelvin: 240 }, { moist: 0 }]) {
    const p = sow(order({ ground: ground(over) }))
    assert.ok(p.count < 60, JSON.stringify(over) + p.count)
  }
})

test('leaves fall under trees only, and indices stay inside the mesh', () => {
  const wood = strew(order({ ground: ground({ shed: 0.8, light: 0.5 }) })),
    open = strew(order())
  assert.ok(wood.indices.length > 1.5 * open.indices.length)
  const n = wood.mesh.byteLength / vertexBytes
  assert.ok(wood.indices.every((i) => i < n))
})

test('levels ask for fewer blades further off', () => {
  for (let k = 1; k < levels.length; k++)
    assert.ok(shareAt(levels[k].from) <= shareAt(levels[k - 1].from))
})

test('the chart is whole, repeatable and changes with what grows', () => {
  for (let scale = 0; scale < texels.length; scale++) {
    const q = { id: 1, world: 26, scale, i: 2, j: 5, ground: ground() }
    const a = survey(q).pixels
    assert.equal(a.length, block * block * 4)
    assert.deepEqual(a, survey(q).pixels)
    const mean = (p, c) => p.reduce((s, v, k) => s + (k % 4 === c ? v : 0), 0) / (block * block)
    assert.ok(mean(a, 3) > 160, 'grass hides soil')
    assert.ok(mean(a, 1) > mean(a, 0), 'grass is green')
    const bare = survey({ ...q, ground: ground({ moist: 0 }) }).pixels
    assert.ok(mean(bare, 0) > mean(bare, 1), 'soil is brown')
    assert.ok(mean(bare, 3) >= 128 && mean(bare, 3) < 140, 'nothing hides it')
  }
})

const expanse = (over = {}) => ({
  id: 1,
  world: 26,
  i: 1,
  j: -1,
  ring: 0,
  n: steps,
  ground: ground(),
  ...over,
})

test('grass goes on past the lawn, from ring to ring without a gap', () => {
  assert.equal(rings[0].from, 0.6 * thinning.reach)
  assert.equal(rings[0].full, thinning.reach)
  rings.forEach(({ side, from, full }, k) => {
    assert.ok(from < full && full < ringEnd(k))
    if (k) assert.equal(ringEnd(k - 1), full, 'one gives way while the next grows in')
    // Whole squares of tufts, or a plot would depend on its neighbours.
    assert.ok(Number.isInteger((side * 16) / rings[k].apart))
  })
})

test('every ring has the same grass, with fewer blades per area', () => {
  const tall = (p) => {
    const u8 = new Uint8Array(p.blades)
    let sum = 0
    for (let i = 0; i < p.count; i++) sum += (u8[i * bladeBytes + 4] / 255) ** 2
    return sum / p.count
  }
  const near = sowFar(expanse())
  assert.deepEqual(bytes(near.blades), bytes(sowFar(expanse()).blades))
  assert.ok(near.count > 2000)
  for (let ring = 1; ring < rings.length; ring++) {
    const p = sowFar(expanse({ ring }))
    assert.ok(Math.abs(p.count / near.count - 1) < 0.15, `${ring}: ${p.count} and ${near.count}`)
    assert.ok(Math.abs(tall(p) / tall(near) - 1) < 0.35, `${ring}: ${tall(p)} and ${tall(near)}`)
  }
})

test('far grass keeps off roads and grows nowhere that the lawn does not', () => {
  assert.equal(sowFar(expanse({ ground: ground({ soil: 0 }) })).count, 0)
  // A road of four metres along the middle of the plot.
  const m = 16,
    { side } = rings[0]
  const metres = Float32Array.from(
    { length: (m + 1) ** 2 },
    (_, k) => Math.abs(((k % (m + 1)) / m - 0.5) * side) - 2,
  )
  const p = sowFar(expanse({ room: { m, metres } }))
  const u16 = new Uint16Array(p.blades)
  assert.ok(p.count > 1000)
  for (let k = 0; k < p.count; k++) {
    const x = (u16[k * 8] / 65535) * (side + 1) - 0.5
    assert.ok(Math.abs(x - side / 2) > 1.9, String(x))
  }
})
