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
if (process.argv.includes('--gpu'))
  test('crown transmittance, diffuse shading and mips follow the sun and camera without stale texels', async t => {
    const results = await withGPU(async () => {
      const { scene, engine, read } = window.fixture
      const { Fields, Field } = await import('/src/gpu/fields.ts')
      const { crownField, crownKernel } = await import('/src/sandbox/land/crownField.ts')
      const { crownProjection } = await import('/tests/crown-reference.ts')
      const { crownSize } = await import('/src/sandbox/land/crownLight.ts')
      const fields = new Fields(engine, [crownKernel])
      const receiver = new Field(scene, fields, crownKernel, crownSize, true)
      const axis = Float64Array.of(-1000, 0, 1000)
      const vertices = new Float32Array(36)
      for (let i = 0; i < 9; i++) vertices[4 * i] = axis[i % 3] * .03 + axis[Math.floor(i / 3)] * .04
      const land = { axis, vertices }, patches = []
      for (let x = -225; x <= 225; x += 25) {
        const trees = []
        for (let k = 0; k < 91; k++) {
          const u = x + (k * 3.79) % 42 - 21, v = ((k * 31) % 61 - 30) * 8.002
          trees.push(u, .03 * u + .04 * v, v, k % 17 ? 1 + (k * 71) % 19 : .17, 0, 0, (k * .53162) % 1, k % 13)
        }
        patches.push({ x, z: 0, trees: Float32Array.from(trees) })
      }
      const alpha = Uint8Array.from({ length: 256 ** 2 }, (_, i) => i * 31 + 7)
      const held = trees => Float32Array.from({ length: trees.length / 8 }, (_, i) => i % 5 === 0 ? .37 : 1)
      const source = [land, patches, alpha, held]
      const field = crownField(receiver, ...source)
      const sun = { x: .6, y: .3, z: -.8 }
      const results = []
      while (!fields.ready()) await new Promise(resolve => setTimeout(resolve, 5))
      for (const [x, z, light = sun] of [[0, 0], [25, 32], [42, -113], [0, 0, { x: -.8, y: .05, z: .6 }],
        [0, 0, { x: 0, y: 1, z: 0 }], [1500, -860], [1600, -860], [0, 0]]) {
        field.update(x, z, light, true)
        fields.flush()
        const actual = await read(receiver.texture)
        const mip = await read(receiver.texture, { level: 1 })
        const cold = crownProjection(...source)
        cold.update(x, z, light, true)
        const image = cold.map
        let peak = 0, sum = 0, large = 0, active = 0, blur = 0, holes = 0
        for (let k = 0; k < image.length; k++) {
          const at = (k >> 1) * 4 + (k & 1)
          const delta = Math.abs(actual[at] - image[k])
          if (delta > 1) large++
          if (actual[at] || image[k]) active++
          if (image[k] >= 24 && !actual[at]) holes++
          peak = Math.max(peak, delta)
          sum += delta
        }
        for (let j = 0; j < crownSize; j += 2) for (let i = 0; i < crownSize; i += 2) for (let c = 0; c < 2; c++) {
          const k = 4 * (i + j * crownSize) + c, r = k + 4 * crownSize
          const avg = (actual[k] + actual[k + 4] + actual[r] + actual[r + 4]) / 4
          blur = Math.max(blur, Math.abs(avg - mip[4 * (i / 2 + j / 2 * crownSize / 2) + c]))
        }
        results.push({ x, z, active, peak, large, holes, blur, mean: sum / (active || 1),
          aligned: JSON.stringify(cold.origin) === JSON.stringify(field.origin) })
      }
      receiver.dispose()
      fields.dispose()
      return results
    })
    t.diagnostic(JSON.stringify(results))
    for (const { x, active, large, holes, blur, mean, aligned } of results) {
      assert.equal(aligned, true)
      if (x > 1000) assert.equal(active, 0, 'an empty chart must remove all prior shadows')
      else assert.ok(active > 90000)
      assert.ok(blur <= 1, 'mip lost the preceding level')
      assert.ok(mean < .01)
      assert.ok(large <= active * .0001)
      assert.equal(holes, 0)
    }
  })
