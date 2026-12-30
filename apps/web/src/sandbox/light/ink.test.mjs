import test from 'node:test'
import assert from 'node:assert/strict'
import { Ink, bar, bare, letters, meets, most, ring } from './ink.ts'

const paint = (shape, rgb = 0xffffff, alpha = 1) => ({ ...shape, rgb, alpha })
/** The same coverage test the shader makes, for a pixel without width. */
const inside = (s, x, z) => {
  const dx = x - s.x, dz = z - s.z
  if ('r' in s) {
    if (Math.abs(Math.hypot(dx, dz) - s.r) > s.w) return false
    return Math.abs(Math.atan2(s.ax * dz - s.az * dx, s.ax * dx + s.az * dz)) <= s.half
  }
  const v = dz * s.ax - dx * s.az, u = dx * s.ax + dz * s.az - s.lean * v
  return Math.abs(u) <= s.hx && Math.abs(v) <= s.hy
}

test('a cell lists every shape that reaches it', () => {
  const ink = new Ink([-40, -40, 80, 80], 4)
  const shapes = [bar([-30, -7], [22, 19], 0.3), ring([3, 4], 21, 0.4), ring([0, 0], 12, 1, 0.3, 1.9), bar([5, -30], [5, 30], 2)]
  for (const s of shapes) ink.add(paint(s))
  for (let x = -39; x < 40; x += 0.37)
    for (let z = -39; z < 40; z += 0.41)
      for (const s of shapes)
        if (inside(s, x, z)) assert.ok(ink.at(x, z).some((q) => q.x === s.x && q.z === s.z && q.ax === s.ax), `${x} ${z}`)
})
test('a wide coat hides what lies under it, bare ground leaves nothing', () => {
  const ink = new Ink([0, 0, 40, 40], 4)
  ink.add(paint(bar([0, 20], [40, 20], 0.3)))
  ink.add(paint(bar([20, 0], [20, 40], 26), 0x111111))
  assert.equal(ink.at(20, 20).length, 1)
  assert.equal(ink.at(1, 20).length, 1)
  ink.add(paint(bar([20, 0], [20, 40], 60), bare))
  assert.equal(ink.at(20, 20).length, 0)
})
test('meets never misses a corner', () => {
  assert.equal(meets(ring([0, 0], 10, 1), 10, 0, 1), 1)
  assert.equal(meets(ring([0, 0], 10, 1, -0.2, 0.2), -10, 0, 1), 0)
  assert.equal(meets(bar([0, 0], [10, 0], 8), 5, 0, 1), 2)
  assert.equal(meets(bar([0, 0], [10, 0], 2), 5, 3, 1), 0)
})
test('letters stay in their box whichever way it is turned', () => {
  for (const turn of [0, 1.1, Math.PI]) {
    const c = Math.cos(turn), s = Math.sin(turn)
    const all = letters('RANGE 0123456789 KEEP CLEAR /-MVWXYZ', [7, -3], [20 * c, 20 * s], [1.2 * s, -1.2 * c])
    let hits = 0
    for (let x = -24; x < 24; x += 0.21)
      for (let y = -4; y < 4; y += 0.17) {
        const px = 7 + x * c + y * s, pz = -3 + x * s - y * c
        if (!all.some((q) => inside(q, px, pz))) continue
        hits++
        assert.ok(Math.abs(x) < 20.01 && Math.abs(y) < 1.21, `${x} ${y}`)
      }
    assert.ok(hits > 400)
  }
})
test('condensed terminal labels preserve the opening between stems', () => {
  for (const glyph of ['V','0','O']) {
    const strokes=letters(glyph,[0,0],[.06,0],[0,.5])
    const ink=(u,v)=>strokes.some(s=>inside(s,u,v))
    assert.equal(ink(0,.34),false,glyph+' aperture')
    assert.ok(ink(-.04,.34)&&ink(.04,.34),glyph+' stems')
    assert.ok(ink(0,-.48),glyph+' base')
  }
})
test('the packed table points at the same shapes', () => {
  const ink = new Ink([0, 0, 64, 64], 4)
  for (let i = 0; i < 40; i++) ink.add(paint(bar([i, 0], [i + 3, 60], 0.2), 0x102030 + i, 0.5))
  const { data, listAt, shapeAt } = ink.pack()
  const i = Math.floor(30 / 4) * ink.columns + Math.floor(10 / 4)
  const n = data[i] % 32, start = Math.floor(data[i] / 32)
  assert.ok(n > 0 && n <= most)
  const wanted = ink.at(10, 30)
  for (let k = 0; k < n; k++) {
    const at = (shapeAt + data[(listAt + start) * 4 + k] * 3) * 4
    assert.equal(data[at + 6], wanted[k].rgb)
    assert.equal(data[at + 7] >> 2, 128)
  }
})
