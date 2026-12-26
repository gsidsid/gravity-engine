import test from 'node:test'
import assert from 'node:assert/strict'
import { child, root } from './exact.ts'
import { founders } from './founders.ts'
import * as L from './litter.ts'
import { tiling } from './variety.ts'

const key = root(5)
const spot = {
  height: 0,
  slope: 0,
  sx: 0,
  sz: 0,
  kelvin: 286,
  moist: 0.4,
  soil: 0.8,
  light: 0.4,
  frozen: 0,
  pool: 0,
  sand: 0,
  fresh: 0.5,
  stone: 0.05,
  clay: 0.4,
  shed: 0.8,
  worn: 0,
  tone: [0.2, 0.15, 0.1],
}
const land = () => spot,
  fine = () => 0.006
const from = [
  { genome: founders.broadleaf, key: child(key, 1), share: 0.8 },
  { genome: founders.conifer, key: child(key, 2), share: 0.2 },
]
const floor = (x, z) => 0.004 * Math.sin(x * 40) * Math.cos(z * 31)
const points = (p) => {
  const out = []
  for (let i = 0; i < p.length; i += 3)
    out.push([p[i], p[i + 1], p[i + 2]].map((v) => v.toFixed(6)).join())
  return out.sort()
}

test('leaves lie the same way whichever square is laid first', () => {
  const lay = (x, z, s) => L.leaves(key, land, from, floor, x, z, s, fine)
  const whole = lay(0, 0, 0.4),
    parts = [
      [0.2, 0.2],
      [0, 0],
      [0.2, 0],
      [0, 0.2],
    ].map(([x, z]) => lay(x, z, 0.2))
  assert.ok(whole.count > 20)
  assert.equal(
    parts.reduce((s, p) => s + p.count, 0),
    whole.count,
  )
  assert.deepEqual(points(parts.flatMap((p) => p.sheet.positions)), points(whole.sheet.positions))
})
test('leaves rest on the ground and on each other', () => {
  const { sheet, bed } = L.leaves(key, land, from, floor, 0, 0, 0.4, fine),
    p = sheet.positions
  for (let i = 0; i < p.length; i += 3) {
    const gap = p[i + 1] - floor(p[i], p[i + 2])
    assert.ok(gap > -0.002 && gap < 0.09, `gap ${gap}`)
  }
  assert.ok(L.rests(bed, 0.2, 0.2) >= floor(0.2, 0.2) - 0.002)
})
test('clods, twigs and scraps are the same from any tile', () => {
  const near = () => 0.0006
  const make = {
    clods: (...b) => L.clods(key, land, floor, ...b, near).positions,
    twigs: (...b) => L.twigs(key, land, from, floor, ...b, near).positions,
    scraps: (...b) => [...L.scraps(key, land, from, floor, ...b, near)].flatMap((s) => [s.x, s.y, s.z]),
  }
  for (const [name, f] of Object.entries(make)) {
    const whole = f(-2, 0, 4, 3)
    assert.ok(whole.length > 100, name)
    assert.deepEqual(points([...f(1, 0, 4, 3), ...f(-2, 0, 1, 3)]), points(whole), name)
  }
})
test('lumps of soil lie on open soil only, and few of them are large', () => {
  const lumps = (over, hidden) =>
    L.clods(
      key,
      () => ({ ...spot, stone: 0, shed: 0, sand: 0, ...over }),
      () => 0,
      0,
      0,
      36,
      36,
      () => 0.022,
      0,
      hidden,
    )
  const count = (...o) => lumps(...o).positions.length
  const open = count({ soil: 1, worn: 0.3 })
  assert.ok(open > 0)
  assert.equal(count({ soil: 0 }), 0)
  assert.ok(count({ soil: 1, worn: 0.3 }, () => 1) < open / 4)
  // Weather leaves fewer large lumps than wheels do.
  assert.ok(count({ soil: 1, worn: 0, fresh: 0 }) < count({ soil: 1, worn: 0, fresh: 1 }) / 3)
  const p = lumps({ soil: 1, worn: 0.3 })
  assert.equal(p.normals.length, p.positions.length)
  assert.equal(p.tones.length, p.positions.length)
  assert.ok(p.indices.every((v) => v < p.positions.length / 3))
})
test('soil never comes round again and is finite everywhere', () => {
  const h = (x, z) => L.earth(key, spot, x, z, 0.002).height
  const far = [1, 2, 4, 8, 16, 64, 256].flatMap((d) => [
    [d, 0, 0],
    [0, 0, d],
    [d, 0, d],
  ])
  assert.ok(tiling(h, far) < 0.2)
  for (const over of [
    { moist: 0, clay: 1 },
    { moist: 1 },
    { sand: 1 },
    { stone: 1 },
    { fresh: 1, worn: 1 },
  ])
    for (let i = 0; i < 300; i++) {
      const e = L.earth(key, { ...spot, ...over }, i * 0.037, i * 0.021, 0.0004)
      assert.ok(Number.isFinite(e.height) && e.tone.every((c) => c >= 0 && c < 1.5))
    }
})
test('nothing falls where nothing sheds', () => {
  const bare = () => ({ ...spot, shed: 0 })
  assert.equal(L.leaves(key, bare, from, floor, 0, 0, 0.4, fine).count, 0)
  assert.equal(L.twigs(key, bare, from, floor, 0, 0, 4, 4, fine).positions.length, 0)
})

test('plates carry the place on the leaf for the shader that cuts them', () => {
  const lay = () => L.leaves(key, land, from, floor, 0, 0, 0.8, () => 0.018, 0.016, true).sheet
  const a = lay(),
    many = a.positions.length / 3
  assert.ok(many > 100)
  assert.equal(a.cuts.length, 3 * many)
  for (let v = 0; v < many; v++) {
    const [who, spot, own] = a.cuts.slice(3 * v, 3 * v + 3)
    assert.equal(who, 0, 'needles are not leaves')
    assert.ok(spot >= 0 && spot <= 242 && spot % 4 < 3)
    assert.ok(own >= 0 && own < 256)
  }
  assert.ok(a.indices.every((i) => i < many))
  assert.deepEqual(a.positions, lay().positions)
})
