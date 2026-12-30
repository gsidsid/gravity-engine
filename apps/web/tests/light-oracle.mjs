import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { withGPUPage } from './gpu-fixture.mjs'

// Texture filtering, stochastic ray directions and binary16 rounding can
// differ between adapters. Select by provenance, never by the result.
export function pathReference({ vendor, architecture, software, platform, arch, cpu, browser }) {
  if (browser !== '161.0.8219.4') return
  if (platform === 'linux' && arch === 'x64' && vendor === 'google' && architecture === 'swiftshader')
    return 'swiftshader'
  if (platform === 'darwin' && arch === 'arm64' && vendor === 'apple' && architecture === '' &&
      software === false && cpu === 'Apple M4 (Virtual)')
    return 'm4'
}

export async function withLightControl(stage, t) {
  const { rows, reference, adapter } = await withGPUPage(async page => {
    const gpu = await page.evaluate(() => {
      const { vendor, architecture, isFallbackAdapter: software } = window.fixture.device.adapterInfo ?? {}
      return { vendor, architecture, software }
    })
    const adapter = { ...gpu, platform: process.platform, arch: process.arch,
      cpu: cpus()[0]?.model, browser: page.context().browser().version() }
    const reference = stage === 'rays' ? 'shared' : pathReference(adapter)
    const file = stage + (reference === 'm4' ? '.m4' : '') + '.f32.gz'
    const encoded = reference && readFileSync(new URL('./baselines/light/' + file, import.meta.url), 'base64')
    const rows = await page.evaluate(async ({ stage, encoded }) => {
      const { exercise } = await import('/tests/gpu-' + stage + '-browser.mjs')
      return exercise(window.fixture, encoded)
    }, { stage, encoded })
    return { rows, reference, adapter }
  })
  if (stage !== 'rays') await t.test(stage + ' agrees with the archived raster control', sub => {
    if (!reference) {
      const why = 'No measured raster reference for ' + JSON.stringify(adapter)
      if (process.argv.includes('--require-reference')) assert.fail(why)
      return sub.skip(why)
    }
    sub.diagnostic(reference + ' ' + JSON.stringify(adapter))
    for (const row of rows) {
      assert.equal(row.reference.classification, 0, JSON.stringify(row))
      for (let i = 0; i < 3; i++)
        assert(row.reference.peak[i] <= .003 && row.reference.mean[i] < .00015, JSON.stringify(row))
    }
  })
  return rows
}
