import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { unpack } from 'raysynapse/dist/shaders.js'
import { flightShader } from '../src/raysynapse/display.ts'
import { withGPU } from './gpu-fixture.mjs'
import { followPlate } from './raysynapse-tracking-browser.mjs'

const name = 'physical-temporal-linear-resolve-ps.wgsl'
const require = createRequire(import.meta.url)
const base = JSON.parse(readFileSync(require.resolve('raysynapse/dist/shaders/base.json'), 'utf8'))
const original = new Map(unpack(base, base)).get(name)
const adapted = flightShader(name, original)

test('tracked detail reuses existing taps and refuses a missing or ambiguous history hook', () => {
  const lookup = 'var bU:vec3<f32> =dG(A/vec3<f32>(bg)*vec3<f32>(abs(b.bt.w)));'
  for (const change of ['', lookup + lookup]) {
    assert.throws(() => flightShader(name, original.replace(lookup, change)), /Review the RaySynapse/)
  }
  const helper = adapted.slice(adapted.indexOf('fn flightTracked('), adapted.indexOf('fn flightCoverage('))
  assert.match(helper, /fn flightDetail\(/)
  assert.doesNotMatch(helper, /texture(Load|Sample|Gather)/)
})

if (process.argv.includes('--gpu')) {
  test('tracked lamps and vents survive jitter without changing native, cuts or rapid turns', async () => {
    const rows = await withGPU(followPlate, [original, adapted])
    assert.equal(rows.length, 6)
    for (let i = 0; i < rows.length; i += 2) {
      const stock = rows[i], tracked = rows[i + 1]
      assert.equal(tracked.invalid, 0, 'nonfinite, negative, or altered depth')
      assert.equal(tracked.changed, 0, 'unsupported frame changed')
      if (stock.width === 64) continue
      assert.ok(stock.missing > 0 && tracked.missing < stock.missing / 2, 'lamp continuity')
      assert.ok(tracked.error < .9 * stock.error, 'integrated louver contrast')
      assert.ok(tracked.off < .075, 'lamp retained after switch-off')
    }
  })
}
