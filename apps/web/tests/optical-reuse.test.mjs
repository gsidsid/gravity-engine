import assert from 'node:assert/strict'
import test from 'node:test'
import { temporalShader } from '../src/sandbox/light/temporal.wgsl.ts'
import { glarePyramid } from '../src/sandbox/light/images.ts'
import { withGPU } from './gpu-fixture.mjs'

// webgpu-light.test exercises the results against all nine direct taps.
// Here exhaust the edge tiles and the extra internal texel on odd displays.
test('one workgroup can share every temporal tap on the native and scaled grids', () => {
  const tile = /@workgroup_size\((\d+), (\d+)\)/.exec(temporalShader)
  const stride = Number(/let j = xy.y \* (\d+) \+ xy.x/.exec(temporalShader)[1])
  const capacity = Number(/var<workgroup> colour: array<vec4f, (\d+)>/.exec(temporalShader)[1])
  for (const axis of [1, 2]) {
    const extent = Number(tile[axis])
    const limit = axis === 1 ? stride : Math.floor(capacity / stride)
    for (const output of [1, 2, 7, 8, 9, 15, 16, 17, 37, 39, 73, 719, 1370, 1921]) {
      for (let input = 2; input <= output + 1; input += 2) {
        const centre = i => Math.floor((2 * i + 1) * input / (2 * output))
        for (let at = 0; at < output; at += extent) {
          const first = Math.max(0, centre(at) - 1)
          const last = Math.min(input - 1, centre(Math.min(at + extent, output) - 1) + 1)
          assert.ok(last - first + 1 <= limit)
        }
      }
    }
  }
})

test('five levels start on four-pixel blocks and crop only the partial edges', () => {
  for (const [width, height] of [[1, 2], [1280, 720], [2432, 1370], [1921, 1083]]) {
    const t = glarePyramid({ width, height }, (_, size) => size)
    assert.deepEqual(t.glow[0], { width: Math.max(2, Math.ceil(width / 4)), height: Math.max(2, Math.ceil(height / 4)) })
    assert.equal(t.glow.length, 5)
    assert.deepEqual(t.wide, t.glow.slice(0, -1))
    assert.deepEqual(t.meter, { width: 1, height: 1 })
    assert.deepEqual(t.glareScale, [width / (4 * t.glow[0].width), height / (4 * t.glow[0].height)])
  }
})

if (process.argv.includes('--gpu')) test('WebGPU glare preserves moving points, Nyquist stripes and dark-panel contrast', async t => {
  const report = await withGPU(async () => {
    const { engine, device, read, fragment, Constants } = window.fixture
    const { glarePyramid } = await import('/src/sandbox/light/images.ts')
    const { Bloom } = await import('/src/sandbox/light/bloom.ts')
    const { filmShader } = await import('/src/sandbox/light/passes.ts')
    const filter = new Bloom(engine)
    function frame(width, height) {
      const images = []
      const target = (label, size) => {
        const rt = engine.createRenderTargetTexture(size, {
          label, type: Constants.TEXTURETYPE_HALF_FLOAT, format: Constants.TEXTUREFORMAT_RGBA,
          samplingMode: Constants.TEXTURE_BILINEAR_SAMPLINGMODE, generateDepthBuffer: false, generateMipMaps: false,
          creationFlags: Constants.TEXTURE_CREATIONFLAG_STORAGE,
        })
        images.push(rt)
        return rt
      }
      const source = target('display', { width, height }), core = target('lamps', { width, height })
      const chain = { ...glarePyramid(source, target), core }
      function fill(input, value) {
        const data = new DataView(new ArrayBuffer(width * height * 8))
        for (let y = 0, i = 0; y < height; ++y) for (let x = 0; x < width; ++x, i += 8) {
          const c = value(x, y)
          for (let j = 0; j < 3; ++j) data.setFloat16(i + j * 2, c, true)
          data.setFloat16(i + 6, 1, true)
        }
        device.queue.writeTexture({ texture: input.texture._hardwareTexture.underlyingResource },
          data, { bytesPerRow: width * 8 }, [width, height])
      }
      return {
        chain, source,
        run(light, lamps) {
          fill(source, light)
          if (lamps) fill(core, lamps)
          engine.beginFrame()
          filter.run(source, chain, !!lamps, 0, { stage: '', times: 0 })
          engine.endFrame()
        },
        dispose() { for (const image of images) image.dispose() },
      }
    }
    let stripe = 0, point = 0, points = 0
    // Put each moving light in a separate strip to test every phase and both
    // edges without paying for a GPU round trip at every single position.
    for (const n of [65, 66, 67, 68]) for (const vertical of [false, true]) {
      const f = vertical ? frame(n * 16, n) : frame(n, n * 16)
      const rotate = fn => vertical ? (x, y) => fn(y, x) : fn
      const first = f.chain.glow[0]
      const at = (x, y) => 4 * (vertical ? x * first.width + y : y * first.width + x)
      f.run(rotate(x => x & 1))
      const bands = await read(first.texture)
      const level = .5 ** 2.2
      for (let x = 1; 4*x + 5 < n; ++x) {
        stripe = Math.max(stripe, Math.abs(bands[at(x, 0)] - level / (1 + .12 * level)))
      }
      f.run(() => 0, rotate((x, y) => y === 16*x + 7 + (x & 3) ? 4 : 0))
      const lights = await read(first.texture)
      for (let p = 0; p < n; ++p) {
        let sum = 0
        for (let y = 4*p; y < 4*p + 4; y++) {
          for (let x = 0; 4*x < n; x++) sum += lights[at(x, y)]
        }
        if (!(sum > 0)) throw Error('Missing point at ' + p + ' of ' + n)
        if (p >= 4 && p < n - 4) point = Math.max(point, Math.abs(sum - .25 * .12 / 1.12))
        points++
      }
      f.dispose()
    }
    // A real film composite must spread a lamp and still resolve a darker
    // unlit panel against the one beside it. Fix the meter at unity.
    const width = 127, height = 63
    const f = frame(width, height)
    f.run(x => x & 8 ? .17 : .11, (x, y) => x === 16 && y > 16 && y < 48 ? 4 : 0)
    const film = await fragment({
      source: filmShader.replace('in vec2 vUV', 'varying vec2 vUV'), width, height, outputs: ['rgba16float'],
      uniforms: ['pitch', 'glareScale', 'bloom', 'frame', 'exposure', 'raw'], samplers: ['source', 'glow', 'meter'],
    })
    async function composite(bloom) {
      film.draw(e => {
        e._bindTexture('source', f.source.texture)
        e._bindTexture('glow', f.chain.wide[0].texture)
        e._bindTexture('meter', f.chain.meter.texture)
        e.setFloat2('pitch', 1 / width, 1 / height)
        e.setFloat2('glareScale', ...f.chain.glareScale)
        e.setFloat('bloom', bloom)
        e.setFloat('exposure', 1)
        e.setFloat('frame', 0)
        e.setFloat('raw', 0)
      })
      const pixels = await film.read()
      const at = x => pixels[4 * (31 * width + x)]
      return { contrast: at(75) - at(67), halo: at(19) }
    }
    const off = await composite(0), on = await composite(.05)
    film.dispose()
    f.dispose()
    filter.dispose()
    return { points, stripe, point, off, on }
  })
  t.diagnostic(JSON.stringify(report))
  assert.equal(report.points, 532)
  assert.ok(report.stripe < .001)
  assert.ok(report.point < .0004)
  assert.ok(report.off.contrast > .03 && report.on.contrast >= .88 * report.off.contrast)
  assert.ok(report.on.halo > report.off.halo + .005)
})
