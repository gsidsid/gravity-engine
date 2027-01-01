import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { child, root } from './exact.ts'
import { individual, names, regional } from './genome.ts'
import { turf } from './sward.ts'
import {
  bladeBytes,
  bladeRange,
  bladeShare,
  block,
  channels,
  fieldCount,
  lawnReach,
  levels,
  longest,
  pairedRings,
  ringEnd,
  ringStart,
  rings,
  shareAt,
  sow,
  sowFar,
  steps,
  strew,
  survey,
  tallestTuft,
  texels,
  thinning,
  tuftCell,
  tuftTop,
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

test('a dense dry plot preserves the full leaf sort and every fade prefix when packed storage grows', () => {
  const data = ground({ moist:.68, soil:.92, stone:.03, kelvin:290, sand:.15, sere:.98 })
  for (let i = 0; i < (steps + 1) ** 2; i++) data[i * channels] = .01 * i
  const hash = createHash('sha256')
  for (const level of levels.keys()) {
    const plot = sow(order({ world:72, i:-4, j:1, level, ground:data }))
    if (!level) assert.equal(plot.count,37960)
    assert.equal(plot.blades.byteLength, plot.count * bladeBytes)
    hash.update(bytes(plot.blades)).update(plot.ranks)
  }
  // Original stable full-precision rank sort at ea2b1221a.
  assert.equal(hash.digest('hex'),'f2384ca1ac4bb78ccf91aa275d694fdfa0ceb4b91b08b8d2f0cb31e34251f010')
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

test('zoom keeps exactly one share of cover across both stretched handovers', () => {
  const smooth = (low, high, x) => {
    const t = Math.min(1, Math.max(0, (x - low) / (high - low)))
    return t * t * (3 - 2 * t)
  }
  for (const stretch of [1, 1.125, 1.267, 1.4, 1.5]) {
    const end = lawnReach(stretch)
    assert.ok(end <= ringStart(1, stretch))
    assert.ok(ringStart(1, stretch) < rings[1].full)
    for (let x = 0; x <= 65; x += 0.125) {
      const near = bladeRange(x, stretch)
      const first = smooth(ringStart(0, stretch), end, x)
      const second = smooth(ringStart(1, stretch), rings[1].full, x)
      const cover = bladeShare(near) / shareAt(near) + first * (1 - second) + second
      assert.ok(Math.abs(cover - 1) < 1e-12, `${x} m, stretch ${stretch}`)
    }
  }
})

test('sampled regional traits keep their exact full-plant random streams', () => {
  const t = turf(root(26))
  for (const species of [...t.grasses, ...t.mosses, ...t.herbs]) {
    const k = child(species.key, 999)
    const all = regional(species, k, names)
    const few = ['dark', 'pigment', 'stems', 'leaflets', 'leaf_m']
    const sparse = regional(species, k, few)
    for (const [x, z] of [[0, 0], [-344, 72], [1544, -360]]) {
      const full = individual(species, k, x, z)
      assert.deepEqual(all(x, z), full)
      const sample = sparse(x, z)
      for (const name of few) assert.equal(sample[name], full[name])
      assert.equal(sample.bark, species.genome.bark)
    }
  }
})

test('packed grass, litter and every colour level match the full individual survey byte for byte', () => {
  // Captured with individual() for every species and cell, before selecting
  // the traits actually read by the ground and the blade renderer.
  const fixtures = [
    [0.6, 288, 0.7, 0, '4f305e664cf699c7e034aa946d02d4311e67677606685965656bffb4dfac7ca3'],
    [0.45, 275, 0.5, 0.4, 'b6ec07f16c50f392e78b620779ad8eb91d791fc0fafc0772172919e156fdb85a'],
    [0.3, 302, 0.55, 0.75, 'c4b74d9e9266c9b83b3192a81856a1f072b024352d206410164e14bd159ebc38'],
    [0.03, 304, 0.2, 1, 'fba9c574b9c0b3fe5b47a69639a1463ca534c2ba9dbb3afad3ec7ac959ec5ec5'],
  ]
  for (const [moist, kelvin, soil, sere, digest] of fixtures) {
    const q = order({ n: steps, ground: ground({ moist, kelvin, soil, sere, shed: 0.15, worn: 0.01 }) })
    const hash = createHash('sha256')
    for (const scale of texels.keys()) hash.update(survey({ ...q, scale }).pixels)
    const add = (p) => hash.update(bytes(p.blades)).update(p.ranks)
    for (const ring of rings.keys()) add(sowFar({ ...q, ring }))
    for (const level of [0, 3, 5]) add(sow({ ...q, level }))
    const litter = strew(q)
    hash.update(bytes(litter.mesh)).update(litter.indices)
    assert.equal(hash.digest('hex'), digest, `${kelvin} K at moisture ${moist}`)
  }
})

test('the distant relief carries measured cover height and stays bare on barren soil', () => {
  for (const scale of texels.keys()) {
    const q = order({ scale })
    const { heights } = survey(q)
    assert.equal(heights.length, (block / tuftCell) ** 2)
    assert.ok(heights.every((v) => v >= 0 && v <= tuftTop))
    assert.ok(heights.some((v) => v > 0.03))
    assert.deepEqual(heights, survey(q).heights)
    assert.ok(survey({ ...q, ground: ground({ soil: 0 }) }).heights.every((v) => v === 0))
  }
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

test('one field buffer keeps every drawable blade through a descent, turn and zoom', () => {
  const minimum = 2 * (2 * Math.tan(0.4) / 1080) * 3
  const smooth = (a, b, x) => {
    const u = Math.min(1, Math.max(0, (x - a) / (b - a)))
    return u * u * (3 - 2 * u)
  }
  const records = ({ blades, count }) => {
    const b = Buffer.from(blades)
    return Array.from({ length: count }, (_, i) =>
      b.toString('hex', i * bladeBytes, (i + 1) * bladeBytes))
  }
  let tested = 0
  for (const [ring, { side }] of rings.entries()) {
    const p = sowFar(expanse({ ring, minimum }))
    const all = sowFar(expanse({ ring }))
    const fullRows = records(all), sent = records(p)
    const index = new Map(sent.map((v, i) => [v, i]))
    // The unbounded survey is rank-sorted. Removing the tail must not
    // change a single surviving byte or the inner fields' second blade.
    assert.deepEqual(sent.sort(), fullRows.slice(0, p.count).sort())
    assert.ok(p.count < all.count * (ring === 1 ? .9 : .75))
    assert.equal(p.blades.byteLength, p.count * bladeBytes)
    assert.ok(p.sight.counts.every(n => n <= p.count))
    const bytes = new Uint8Array(all.blades), words = new Uint16Array(all.blades)
    if (ring < pairedRings) {
      const heights = fullRows.map((_, i) => (bytes[i * bladeBytes + 4] / 255) ** 2 * longest)
      heights.sort((a, b) => b - a)
      const t = Math.min(1, Math.max(0, (.32 - heights[Math.ceil(all.count / 4) - 1]) / .14))
      assert.equal(p.sight.thin, t * t * (3 - 2 * t))
      assert.equal(p.sight.tallest, heights[0])
    }
    const at = (k) => (words[k] / 65535) * (side + 1) - 0.5
    // The output lens may change after sowing. Exercise the moving ramp
    // between the first two fields on both sides of the terrain.
    for (let k = 0; k < 72; k++) {
      const stretch = 1 + (k % 5) / 8, pitch = minimum * [1, 0.5, 0.12, 1.45][k % 4]
      const start = ringStart(ring, stretch)
      const full = ring ? rings[ring].full : lawnReach(stretch)
      const end = ringEnd(ring)
      const next = rings[ring + 1] ? ringStart(ring + 1, stretch) : 2 * start
      const x = side * (0.5 + 1.34 * Math.cos(k / 9)), z = side * (0.5 + 1.15 * Math.sin(k / 9))
      const y = side * (1.92 - k / 38)
      const edge = (x) => Math.max(0, -0.5 - x, x - side - 0.5)
      const near = Math.hypot(edge(x), y, edge(z))
      const count = fieldCount(p.sight, ring, near, pitch)
      for (let i = 0; i < all.count; i++) {
        const d = Math.hypot(at(8 * i) - x, y, at(8 * i + 1) - z)
        const share = Math.min(1, (start / d) ** 2) * smooth(start, full, d) * (1 - smooth(next, end, d))
        const rank = bytes[i * bladeBytes + 12] / 255
        const height = (bytes[i * bladeBytes + 4] / 255) ** 2 * tallestTuft
        if (rank >= share || height <= d * pitch) continue
        tested++
        if (!(index.get(fullRows[i]) < count)) assert.fail(`ring ${ring}, pose ${k}, missing blade ${i} at ${d} m`)
      }
    }
  }
  assert.ok(tested > 10000)
})
