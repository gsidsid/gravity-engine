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

if (process.argv.includes('--gpu'))
  test('only a current orbital tile grows the WebGPU arrays, and zooms keep both ray passes bound', async () => {
    const result = await withGPU(async () => {
      const { scene, read } = window.fixture
      const { createGlobe } = await import('/src/sandbox/aloft/globe.ts')
      const { cellOf, grain, side, span, layers } = await import('/src/sandbox/aloft/tiles.ts')
      const shader = {
        setTexture(name, texture) { this[name] = texture; return this },
        setFloat() { return this }, setFloat3() { return this }, setArray3() { return this }, setArray4() { return this },
      }
      const original = window.Worker, jobs = [], initial = scene.textures.length
      window.Worker = class {
        postMessage(ask) { jobs.push({ ask, worker: this }) }
        terminate() {}
      }
      const globe = createGlobe(scene, shader, () => {})
      const update = (now, height, below) => globe.update({
        flight: { theme: 'meadow', seed: 2027, port: false, globe: true, day: 4 },
        frame: [[0,1,0],[1,0,0],[0,0,-1]], below, height, pixel: .003, seconds: 0, now,
      })
      const sizes = () => [shader.tileColour, shader.tileRelief].map(field => {
        const texture = field.getInternalTexture()._hardwareTexture.underlyingResource
        return [texture.width, texture.height, texture.depthOrArrayLayers, texture.format]
      })
      function firstTile(face) {
        while (jobs.length) {
          const { ask, worker } = jobs.shift()
          const count = ask.kind === 'tile' ? side * side : ask.width * (ask.end - ask.from)
          const pixels = new Uint8Array(count * (ask.kind === 'sky' ? 4 : grain))
          if (ask.kind === 'tile') {
            pixels[0] = 37
            new DataView(pixels.buffer).setFloat16(4, -2.5, true)
          }
          worker.onmessage({ data: { ask, pixels } })
          if (ask.kind === 'tile' && ask.face === face) return ask
        }
        throw Error('No tile request for face ' + face)
      }
      const a = [1,0,0], b = [0,1,0]
      const report = {}
      try {
        update(0, .0001, a)
        report.cold = sizes()
        const placeholders = [shader.tileColour, shader.tileRelief]
        update(1, .1, a)
        firstTile(0)
        update(2, .1, b) // stale reply for face 0
        report.stale = sizes()
        const ask = firstTile(1)
        update(3, .1, b)
        report.live = sizes()
        report.retired = placeholders.every(texture => !scene.textures.includes(texture))
        const cell = cellOf(ask)
        const region = { x: cell % span * side, y: Math.floor(cell / span) * side, z: ask.level % layers, width: 1, height: 1 }
        const colour = shader.tileColour, relief = shader.tileRelief
        report.texel = [(await read(colour, region))[0], (await read(relief, region))[0]]
        update(4, .0001, b)
        update(5, .1, b)
        const near = { ...shader, tileRelief: null }, far = { ...shader, tileColour: null, tileRelief: null }
        globe.lend(near)
        globe.lend(far, true)
        report.kept = near.tileRelief === relief && far.tileColour === colour && far.tileRelief === relief
      } finally {
        globe.dispose()
        window.Worker = original
      }
      report.leaked = scene.textures.length - initial
      return report
    }, undefined, { flight: false })
    const size = n => [[n, n, 5, 'rgba8unorm'], [n, n, 5, 'rgba16float']]
    assert.deepEqual(result, {
      cold: size(1), stale: size(1), live: size(1024), retired: true, texel: [37, -2.5], kept: true, leaked: 0,
    })
  })
