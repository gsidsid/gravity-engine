import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('flight deck outputs preserve material IDs and exclude weather from the pressure frame', async () => {
    const p = await withGPU(async () => (await import('/tests/gpu-cockpit-browser.mjs')).deck(window.fixture))
    for (const row of Object.values(p)) assert.ok(row.finite, row.name)
    for (const key of ['shell','glass','cloth','lamp','hot']) {
      assert.deepEqual(p[key].tags, [key==='glass' ? 10 : 9])
      assert.ok(p[key].energy>0)
    }
    assert.ok(p.hot.energy>p.shell.energy)
    assert.deepEqual(p.rehearsal.tags,[0])
    assert.equal(p.invisible.alpha,0)
    assert.ok(p.clear.alpha>0)
    assert.ok(p.strike.changed>8 && p.strike.changed<500, JSON.stringify(p.strike))
    assert.ok(p.strike.alpha>p.clear.alpha && p.strike.wrongSide===0)
    assert.equal(p.repeat.energy,p.strike.energy)
    assert.equal(p.repeat.alpha,p.strike.alpha)
    for (const key of ['otherPane','coveredStrike','restored']) {
      assert.equal(p[key].changed,0,key)
      assert.equal(p[key].energy,p.clear.energy,key)
    }
    assert.equal(p.covered.alpha,p.clear.alpha)
    assert.equal(p.covered.energy,p.clear.energy)
    for (const key of ['rain','frost','dust']) assert.ok(p[key].alpha>p.clear.alpha, key)
  })
