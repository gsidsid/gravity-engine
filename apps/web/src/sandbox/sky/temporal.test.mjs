import assert from 'node:assert/strict'
import { withGPU } from '../../../tests/gpu-fixture.mjs'
import test from 'node:test'
import { cloudBlock } from './handoff.ts'

// node apps/web/src/sandbox/sky/temporal.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('a descending camera keeps the bank in front of the ground on every phase', async () => {
    const rows = await withGPU(async side => {
      const { cloudHistory, historyVertex, skyLayer } = await import('/src/sandbox/sky/history.wgsl.ts')
      const { scene, fragment, Matrix, RawTexture, Constants, ShaderLanguage } = window.fixture
      const samplers = ['newLight', 'oldLight', 'newBeside', 'oldBeside']
      const options = {
        source: cloudHistory, shaderLanguage: ShaderLanguage.WGSL, width: side, height: side, outputs: ['rgba8unorm', 'rgba8unorm'], samplers,
        uniforms: ['fromScreen', 'before', 'turned', 'known', 'went', 'layer', 'turn'],
        // Every phase sees the same descending ray. No change in colour or opacity
        // gives away the error if the distance from the previous eye survives.
        vertexShader: historyVertex.replace('vertexInputs.position * .5 + .5', 'vec2f(.5)'),
      }
      let fx = await fragment(options)
      // Scale the old and new distances together to fit the byte target.
      const inputs = []
      function input(unit, pixels) {
        inputs[unit]?.dispose()
        const texture = RawTexture.CreateRGBATexture(new Uint8Array(pixels), pixels.length / 4, 1, scene,
          false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE)
        texture.wrapU = Constants.TEXTURE_CLAMP_ADDRESSMODE
        inputs[unit] = texture
      }
      for (const unit of [0, 1, 2, 3])
        input(unit, unit < 2 ? [76, 76, 76, 0] : unit === 2 ? [18, 0, 12, 0] : [216, 0, 210, 0])
      let from = Matrix.Translation(0, 0, -1)
      let before = Matrix.FromArray([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, -1, 0, 0, 0, 0])
      function render(x, y, z, local = true) {
        fx.draw(e => {
          for (const [i, name] of samplers.entries()) e.setTexture(name, inputs[i])
          e.setMatrix('fromScreen', from).setMatrix('before', before)
          e.setMatrix3x3('turned', [1, 0, 0, 0, 1, 0, 0, 0, 1])
          e.setFloat('known', 1).setInt('layer', local ? skyLayer.local : skyLayer.banks)
          e.setFloat3('went', x, y, z).setInt2('turn', 0, 0)
        })
      }
      async function draw(travel, local = true) {
        render(0, 0, travel, local)
        const pixels = await fx.read(1)
        return Array.from(pixels).filter((_, i) => i % 4 === 0 || i % 4 === 2)
      }
      const distances = [await draw(0), await draw(-0.006), await draw(-0.094)]
      // Over the 1,000 km globe, a byte step of weighted distance
      // spans 3.92 km. Zoom 94 km toward clouds seen from above.
      function row(unit, ...pixels) {
        input(unit, pixels.flatMap(([r, a, b = 0, g = 0]) => [r, g, b, a]))
      }
      const depths = async step => (await draw(step, false)).filter((_, i) => !(i % 2))
      row(2, [8, 0])
      row(3, [32, 255])
      const descending = []
      for (const step of [0, -0.00005, -0.0001, -0.094]) descending.push(await depths(step))
      row(2, [32, 0])
      row(3, [8, 255])
      const ascending = await depths(0.094)
      // A rim from the previous exposure survives between the new
      // rays. Its depth must follow the adjacent visible bank.
      async function first(step) {
        render(0, 0, step, false)
        const pixel = await fx.read(1)
        return [pixel[0], pixel[3]]
      }
      row(0, [0, 255], [0, 0])
      row(1, [0, 0])
      row(2, [0, 0], [8, 0])
      row(3, [32, 255])
      const rim = await first(-0.094)
      // After a zoom, a clear ray sees the same ice veil and light
      // at sea level whether its neighbour contains cloud or not.
      async function shade(step, neighbour) {
        row(0, [0, 255], [0, neighbour])
        row(1, [0, 255])
        row(2, [0, 0, 164, 8], [8, 0, 164, 8])
        row(3, [0, 0, 72, 40])
        render(0, 0, step, false)
        const pixel = await fx.read(1)
        return [pixel[1], pixel[2]]
      }
      const shadeAtRim = []
      for (const step of [0, 0.00005, 0.0001, 0.008, -0.008]) shadeAtRim.push(await shade(step, 0))
      const openSky = await shade(0.008, 255)
      // Across a fractional texel, the bilinear depth weight differs
      // from the sharp colour weight. The bank itself is flat.
      row(0, [0, 127])
      row(1, [0, 255], [0, 255], [0, 0], [0, 255])
      row(2, [64, 0])
      row(3, [0, 0], [0, 0], [128, 255], [0, 0])
      const flat = await first(0)
      row(1, [0, 255])
      row(3, [0, 0])
      // Look straight down through the last 44% of an overcast deck.
      from = Matrix.FromArray([1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, -1, 0, 1])
      before = Matrix.FromArray([1, 0, 0, 0, 0, 0, 0, -1, 0, -1, 0, 0, 0, 0, 0, 1])
      const clear = [
        [0, 0, 0, 255],
        [0, 0, 0, 0],
      ]
      const bank = [
        [48, 42, 36, 143],
        [9, 0, 1, 112],
      ]
      async function cross(previous, current, metres, lateral = 0) {
        const data = [current[0], previous[0], current[1], previous[1]]
        data.forEach((values, i) => input(i, values))
        render(lateral / 1000, metres / 1000, 0)
        const firstPixel = async i => [...await fx.read(i, { width: 1, height: 1 })]
        return [await firstPixel(0), await firstPixel(1)]
      }
      const falling = await cross(bank, clear, -81)
      const sideways = await cross(clear, bank, -12, 221)
      const exit = await cross(sideways, clear, -20, 92)
      // Two neighbouring rays straddle a distant cloud. Either old
      // sample still fits their range, even after a rapid climb.
      async function between(metres, opening = false) {
        const air = [0, 255], thick = [128, 0]
        const near = [0, 0], deep = [224, 255, 224]
        row(0, ...(opening ? [thick, air] : [air, thick]))
        row(1, opening ? thick : air)
        row(2, ...(opening ? [deep, near] : [near, deep]))
        row(3, opening ? deep : near)
        render(0, metres / 1000, 0)
        const pixel = await fx.read(0, { x: 1, y: 1, width: 1, height: 1 })
        return 255 - pixel[3]
      }
      const closing = []
      for (const metres of [0, 12, 25, 48]) closing.push(await between(metres))
      // A distant, opaque deck translates directly along the central ray.
      // Its adjacent observations have different illumination and agree on
      // occupancy. Keep history between fresh phases unless the front is near.
      async function alongRay(metres, range) {
        row(0, [10, 0], [220, 0])
        row(1, [174, 0])
        row(2, [range, 255, range], [range, 255, range])
        row(3, [range, 255, range])
        render(0, metres / 1000, 0)
        return (await fx.read(0, { x: 1, y: 1, width: 1, height: 1 }))[0]
      }
      const stable = await alongRay(0, 240)
      const distant = await alongRay(25, 240)
      const closeUp = await alongRay(25, 18)
      const result = {
        stable, distant, closeUp,
        shadeAtRim,
        openSky,
        sideways,
        exit,
        sideClear: await cross(exit, clear, -20, 92),
        distances,
        descending,
        ascending,
        rim,
        flat,
        falling,
        after: await cross(falling, clear, -81),
        rising: await cross(clear, bank, 81),
        slow: await cross(bank, clear, -6),
        jump: await cross(bank, clear, -350),
        far: await cross([bank[0], [48, 0, 28, 112]], clear, -81),
        closing,
        opening: await between(-48, true),
      }
      fx.dispose()

      // A clear orbital ray still carries shaded sunlight when any
      // neighbour is cloudy. Exercise all eight positions in the four
      // alpha gathers and the fully clear interior on the same device.
      fx = await fragment({ ...options, width: 3 * side, height: 3 * side })
      row(1, [0, 255])
      row(3, [0, 0])
      const field = (channel, masked) => {
        const bytes = new Uint8Array(36)
        for (let i = 0; i < 9; i++) if (i !== masked) bytes[i * 4 + channel] = 255
        return RawTexture.CreateRGBATexture(bytes, 3, 3, scene, false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE)
      }
      inputs[2].dispose()
      inputs[2] = field(2)
      result.interior = []
      for (const hidden of [-1, 0, 1, 2, 3, 5, 6, 7, 8]) {
        inputs[0].dispose()
        inputs[0] = field(3, hidden)
        render(0, 0, 0, false)
        result.interior.push((await fx.read(1, { x: side, y: side, width: 1, height: 1 }))[2])
      }
      fx.dispose()
      for (const texture of inputs) texture.dispose()
      return result
    }, cloudBlock)
    assert.equal(rows.interior[0], 255)
    for (const indirect of rows.interior.slice(1)) assert.ok(Math.abs(indirect - 128) <= 1, JSON.stringify(rows.interior))
    assert.equal(rows.stable, 174)
    assert.equal(rows.distant, rows.stable)
    assert.ok(rows.closeUp < rows.distant - 20)
    assert.deepEqual(rows.sideClear, rows.after)
    const [stationary, cruise, brisk, rush] = rows.closing
    assert.equal(stationary, 0)
    assert.equal(cruise, stationary)
    assert.ok(cruise < brisk && brisk < rush)
    assert.ok(rush >= 50 && rush <= 90)
    assert.ok(Math.abs(rows.opening + rush - 255) <= 2)
    const [still, slow, fast] = rows.distances
    for (const [i, v] of fast.entries()) {
      assert.equal(v, i % 2 ? 12 : 18)
      assert.ok(v < slow[i] && slow[i] < still[i])
    }
    const [held, moving, close, zoom] = rows.descending
    assert.deepEqual([...new Set(held)].sort((a, b) => a - b), [20, 32])
    for (const [i, v] of zoom.entries()) {
      assert.equal(v, 8)
      assert.equal(close[i], v)
      assert.ok(v < moving[i] && moving[i] < held[i])
      assert.equal(rows.ascending[i], 32)
    }
    assert.equal(rows.rim[0], 4)
    assert.deepEqual(rows.openSky, [8, 164])
    const [fixed, halfway, ...moved] = rows.shadeAtRim
    assert.deepEqual(fixed, [24, 118])
    assert.deepEqual(halfway, [16, 141])
    for (const shade of moved) assert.deepEqual(shade, rows.openSky)
    assert.ok(Math.abs(rows.rim[1] - 128) <= 1)
    assert.ok(rows.flat[1] > 96)
    assert.ok(Math.abs(2 * rows.flat[0] - rows.flat[1]) <= 1)
    for (const [light] of [rows.falling, rows.rising, rows.sideways, rows.exit]) {
      assert.ok(Math.abs(light[3] - 199) <= 1, JSON.stringify(light))
      assert.ok(Math.abs(light[0] - 24) <= 1)
    }
    assert.equal(rows.falling[1][3], 0)
    assert.equal(rows.rising[1][3], 112)
    for (const [light] of [rows.after, rows.slow, rows.jump, rows.far])
      assert.deepEqual(light, [0, 0, 0, 255])
  })
