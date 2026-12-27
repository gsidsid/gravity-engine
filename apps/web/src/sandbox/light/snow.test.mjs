import test from 'node:test'
import assert from 'node:assert/strict'

const { deposits, liquids, packDeposit } = await import('./matter.ts')

test('every deposit packs to four vectors of finite numbers', () => {
  for (const d of Object.values(deposits)) {
    const v = packDeposit(d)
    assert.equal(v.length, 16)
    assert.ok(v.every(Number.isFinite))
    assert.ok(d.fresh.every((c, i) => c > 0 && c <= 1 && c >= d.worn[i]))
  }
})
test('regolith without air does not drift, and minerals do not melt', () => {
  assert.equal(deposits.regolith.drifts, 0)
  assert.equal(deposits.sand.melts, Infinity)
  assert.ok(liquids.methane.boils < liquids.water.freezes)
})

const { Ledger, sheets, slotOf, wanted } = await import('./ledger.ts')

test('a treadmill sheet never asks for two pieces in one place', () => {
  for (const [x, z] of [[0, 0], [-1234.5, 777], [7.99, -8.01]])
    for (const sheet of Object.values(sheets)) {
      const all = wanted(sheet, x, z)
      const places = new Set(all.map((p) => slotOf(sheet, p).i + ',' + slotOf(sheet, p).j))
      assert.equal(places.size, (sheet.size / sheet.piece) ** 2)
    }
})
test('snow settles only where all neighbours have heights, and work ends', () => {
  const l = new Ledger(sheets.near)
  let traced = 0, settled = 0, steps = 0
  for (; steps < 500; steps++) {
    const w = l.next(3, 4, 1, 2, 2)
    for (const p of w.settle)
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) assert.ok(l.known({ x: p.x + i, z: p.z + j }))
    traced += w.trace.length; settled += w.settle.length
    if (!w.trace.length && !w.settle.length) break
  }
  assert.equal(traced, 64); assert.equal(settled, 36); assert.ok(steps < 60)
  // A new depth settles again without new rays. A walk renews one edge only.
  const again = l.next(3, 4, 2, 2, 99)
  assert.equal(again.trace.length, 0); assert.equal(again.settle.length, 36)
  const moved = l.next(3 + 16, 4, 2, 99, 99)
  assert.equal(moved.trace.length, 8)
})

const { across, bankCount, bankReach, bankStart, bedClearance, gridCells, ringPlaces, rings, windSize } = await import('./rings.ts')
const { adopt, covers, look, seen } = await import('../view/detail.ts')

test('the last wind banks follow the output lens and the Frost deck has its own clearance', t => {
  const old = seen()
  t.after(() => adopt(old))
  look(.8, 1080)
  const far = bankReach('wide')
  for (const layer of ['near', 'wide']) assert.ok(Math.abs(covers(windSize[layer], bankReach(layer)) - 2) < 1e-6)
  // At 1080p and 0.8 rad a one-metre lip reaches three output pixels.
  assert.ok(bankReach('near') > 425 && bankReach('near') < 427)
  assert.equal(bedClearance({ x: -744, y: 812, z: -196 }, 1), 2)
  assert.equal(bedClearance({ x: -744, y: 808, z: 196 }, 1), 2)
  assert.equal(bedClearance({ x: -744, y: 812, z: -196 }, 0), 812)
  assert.equal(bedClearance({ x: -200, y: 812, z: 1500 }, 1), 812)
  look(.8, 2160)
  assert.equal(bankReach('wide'), 2 * far)
  const rings = ringPlaces(2.1, 0, -4.3)
  assert.ok(rings.at(-1) > 147)
  for (const y of [17.999, 18, 35.999, 36, 140]) assert.deepEqual(ringPlaces(2.1, y, -4.3), rings)
})

test('nested grids of snow meet in shared points and leave no gap', () => {
  for (const [x, y, z] of [[0, 2, 0], [-203.37, 1.7, -1152.91], [811.2, 140, 33.3]]) {
    const p = ringPlaces(x, y, z)
    for (let r = 1; r < rings; r++) {
      const [ax, az, cell, half] = p.slice(4 * r - 4, 4 * r),
        [bx, bz, wide, reach] = p.slice(4 * r, 4 * r + 4)
      assert.equal(wide, 2 * cell)
      // The rim of a grid lies on corners of the next one, and inside it.
      for (const d of [ax - half - bx, az - half - bz]) assert.equal(Math.abs(d % wide), 0)
      assert.ok(Math.abs(ax - bx) + half < reach && Math.abs(az - bz) + half < reach)
      // The hole in the middle never reaches past the finer grid.
      assert.ok((across / 4 - 3) * wide + Math.max(Math.abs(ax - bx), Math.abs(az - bz)) <= half)
    }
  }
  const { positions, indices } = gridCells()
  assert.ok(indices.every((i) => i < positions.length / 3))
})

test('a reflected bank draws a full centre and unbroken outer rings with the original indices', () => {
  const { positions, indices } = gridCells()
  const cells = across ** 2 - (across / 2 - 6) ** 2
  assert.equal(bankCount(0), 911520)
  for (let first = 0; first < rings; ++first) {
    const counts = Array(rings).fill(0)
    for (let i = 0; i < bankCount(first); i += 6) {
      const offset = 3 * indices[i]
      const r = positions[offset + 2] + first
      assert.ok(r >= first && r < rings)
      const x = positions[offset], z = positions[offset + 1]
      assert.ok(x >= -across / 2 && z >= -across / 2 && x < across / 2 && z < across / 2)
      if (r > first) assert.ok(Math.max(Math.abs(x + .5), Math.abs(z + .5)) >= across / 4 - 3)
      ++counts[r]
    }
    assert.deepEqual(counts, counts.map((_, r) => r < first ? 0 : r === first ? across ** 2 : cells))
  }
  assert.equal(bankStart(0, 1000), 0)
  assert.equal(bankStart(128, -1), 0)
  assert.equal(bankStart(128, 15.99), 0)
  assert.equal(bankStart(128, 16), 1)
  assert.equal(bankStart(128, 64), 3)
  assert.equal(bankStart(64, 64), 4)
  assert.equal(bankStart(128, 1000), 4)
})
