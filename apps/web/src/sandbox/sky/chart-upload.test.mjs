import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from '../../../tests/gpu-fixture.mjs'

// node apps/web/src/sandbox/sky/chart-upload.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('orbital tiles preserve colour, signed relief and the adjacent cells as the level wraps', async () => {
    const counts = await withGPU(async () => {
      const { scene, device, read, RawTexture2DArray, Constants } = window.fixture
      const { tileWriter } = await import('/src/sandbox/sky/charts.ts')
      const { grain, side, span, layers } = await import('/src/sandbox/aloft/tiles.ts')
      const array = type => new RawTexture2DArray(null, side * 2, side * 2, layers,
        Constants.TEXTUREFORMAT_RGBA, scene, false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE, type)
      const colour = array(Constants.TEXTURETYPE_UNSIGNED_BYTE), relief = array(Constants.TEXTURETYPE_HALF_FLOAT)
      const write = tileWriter(colour, relief)
      const data = new Uint8Array(grain * side * side), view = new DataView(data.buffer)
      const channel = (i, k, seed) => (Math.floor(i / side) * 23 + (i % side) * 7 + k * 29 + seed) & 255
      function upload(level, cell, seed) {
        for (let i = 0; i < side * side; i++) for (let k = 0; k < 4; k++) {
          const value = channel(i, k, seed)
          data[grain * i + k] = value
          view.setFloat16(grain * i + 4 + 2 * k, (value - 128) / 8, true)
        }
        write(device.queue, level, cell, data)
        data.fill(0)
      }
      // Submit several writes from the same scratch storage before reading.
      upload(1, span + 1, 19)
      upload(2, span + 1, 55)
      upload(1, 1, 151)
      upload(layers + 1, span + 1, 220)
      let checked = 0, errors = 0
      for (const [x, y, z, seed] of [[side, side, 1, 220], [side, side, 2, 55], [side, 0, 1, 151], [0, side, 1]]) {
        const region = { x, y, z, width: side, height: side }
        const rgba = await read(colour, region), slope = await read(relief, region)
        for (let i = 0; i < side * side; i++) for (let k = 0; k < 4; k++) {
          const byte = seed === undefined ? 0 : channel(i, k, seed)
          const height = seed === undefined ? 0 : (byte - 128) / 8
          if (rgba[4 * i + k] !== byte || slope[4 * i + k] !== height) errors++
          checked++
        }
      }
      return { checked, errors }
    }, undefined, { flight: false })
    assert.ok(counts.checked > 0)
    assert.equal(counts.errors, 0)
  })
