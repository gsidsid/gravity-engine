import test from 'node:test'
import assert from 'node:assert/strict'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('survey generation keeps the terrain triangles and solar horizon in step with the latest accepted survey', async t => {
    const report = await withGPU(async () => {
      const { scene, engine, read } = window.fixture
      const { Fields, Field } = await import('/src/gpu/fields.ts')
      const { horizonKernel, horizonSize, horizonInputs } = await import('/src/sandbox/view/horizonField.ts')
      const { poolField } = await import('/tests/field-oracles.mjs')
      const fields = new Fields(engine, [horizonKernel])
      const map = new Field(scene, fields, horizonKernel, horizonSize)
      while (!fields.ready()) await new Promise(resolve => setTimeout(resolve, 4))
      const cancelled = () => { throw Error('obsolete survey was built') }
      const discarded = new Field(scene, fields, horizonKernel, horizonSize)
      discarded.schedule(cancelled)
      discarded.dispose()
      const reports = []
      for (const n of [1, 5, 83, 257, 5]) {
        const axis = (scale, origin) => Float64Array.from({ length: n }, (_, i) => origin + (i - (n >> 1)) ** 3 * scale)
        const spacing = 7200 / Math.max(1, n >> 1) ** 3
        const east = axis(spacing, 4781901.03125), south = axis(spacing * .83, -2300000.002)
        const vertices = new Float32Array(n * n * 4)
        for (let j = 0; j < n; j++)
          for (let i = 0; i < n; i++)
            vertices[(i + j * n) * 4] = 780 + Math.sin(.5 * i) * Math.cos(.13 * j) * 1848
        const region = { east, south, sea: n === 1 ? 12 : -23, vertices }
        const light = n < 10 ? { x: -.35, y: .63, z: .72 } : { x: .72, y: .09, z: -.68 }
        map.schedule(cancelled)
        map.schedule(() => horizonInputs(region, light))
        fields.flush()
        const expected = poolField(region, light)
        const actual = await read(map.texture)
        let changed = 0, peak = 0, shadow = 0, opacity = 0
        for (let i = 0; i < expected.length; i += 4) {
          const dh = Math.abs((expected[i] - actual[i]) * 256 + expected[i + 1] - actual[i + 1])
          const ds = Math.abs(actual[i + 2] - expected[i + 2])
          if (dh || ds) changed++
          peak = Math.max(peak, dh)
          shadow = Math.max(shadow, ds)
          if (actual[i + 3] !== 255) opacity++
        }
        reports.push({ n, pixels: expected.length / 4, peak, shadow, changed, opacity })
      }
      map.dispose()
      fields.dispose()
      return reports
    })
    t.diagnostic(JSON.stringify(report))
    for (const { pixels, peak, shadow, changed, opacity } of report) {
      assert.equal(opacity, 0)
      assert.equal(pixels, 512 ** 2)
      assert.ok(peak <= 1, 'height exceeded a 1/16 metre quantization step')
      assert.ok(shadow <= 1, 'horizon changed by more than one code value')
      assert.ok(changed <= pixels * .005)
    }
  })
