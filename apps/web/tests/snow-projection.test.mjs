import test from 'node:test'
import assert from 'node:assert/strict'
import { withGPU } from './gpu-fixture.mjs'
import { adopt, look, seen, covers } from '../src/sandbox/view/detail.ts'
import { across, bankCount, bankExtent, bankLevel, finest, ringPlaces, rings, sinks } from '../src/sandbox/light/rings.ts'

test('snow rings retire at the output lens, continuously in both directions', t => {
  const previous = seen()
  t.after(() => adopt(previous))
  const high = 60
  for (const [fov, height] of [[.49, 2160], [.87, 1080], [1.05, 720]]) {
    look(fov, height)
    assert.equal(bankLevel(0, high), 0)
    assert.equal(bankLevel(high, high), 0)
    const step = finest / seen().pixel / 1024
    let before = 0
    for (let i = 1; i <= 16384; i++) {
      const clearance = i * step, level = bankLevel(clearance + high, high)
      assert.ok(level >= before && level - before < .01)
      assert.ok(Math.abs(level - bankLevel(-clearance - sinks, high)) < 1e-9)
      const base = Math.floor(level)
      if (base) assert.ok(covers(2 * finest * 2 ** base, clearance) <= 2.00001)
      if (level > base) assert.ok(covers(4 * finest * 2 ** base, clearance) <= 4.00001)
      before = level
    }
    assert.equal(before, rings - 1)
  }
  look(.8, 720)
  const wide = bankLevel(380, high)
  look(.4, 720)
  assert.ok(bankLevel(380, high) < wide)
  look(.8, 1440)
  assert.ok(bankLevel(380, high) < wide)
  assert.ok(bankCount(Math.floor(wide)) < bankCount(0))
})

test('a fully collapsed centre samples parent lattice points, including across snapped negative coordinates', () => {
  for (const eye of [-1754.111, -51.5, -1.011, 0, .753, 90.57, 1843.487]) {
    const places = ringPlaces(eye, 0, eye)
    for (let i = 0; i < rings; i++) {
      const [origin,, cell] = places.slice(i * 4)
      for (let j = -across / 2; j <= across / 2; j++) {
        const coarse = origin + 2 * Math.floor(j / 2) * cell
        assert.ok(Math.abs(coarse - eye) <= bankExtent)
        if (i + 1 < rings)
          assert.equal(Number.isInteger((coarse - places[4 * i + 4]) / (cell * 2)), true)
      }
    }
  }
})

if (process.argv.includes('--gpu')) test('bank surfaces survive changes of altitude, origin, lens and independent reflection draws', async t => {
  const { results, away } = await withGPU(async () => {
    const { banks } = await import('/tests/snow-projection-browser.mjs')
    return banks(window.fixture)
  })
  t.diagnostic(JSON.stringify(results))
  assert.equal(away, false)
  for (const r of results) {
    assert.ok(r.visible > 4000, 'fixture must see real snow')
    assert.ok(r.mismatches / r.visible < .01)
    assert.ok(r.value < 1 && r.normals < 1)
    if (r.height === 12) {
      assert.equal(r.after, r.before)
      assert.equal(r.value + r.normals + r.mismatches, 0)
    }
  }
  assert.ok(results[3].after < results[3].before)
  assert.ok(results[4].after > results[3].after)
})
