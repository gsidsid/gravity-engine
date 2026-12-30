import assert from 'node:assert/strict'
import test from 'node:test'
import { bare, form, known, paint, piece, sub, weather } from '../src/sandbox/genesis/skin.ts'
import { withGPU } from './gpu-fixture.mjs'

const earth = { pressure_pa: 101325, oxygen: 1, liquid_m_y: .9, dust: .05,
  dust_tone: [.36, .28, .19], life: 1, bare_ky: 8, flakes: .5 }
const desert = { ...earth, liquid_m_y: .12, dust: .4, dust_tone: [.46, .3, .18], life: .35, bare_ky: 20 }
const moon = { pressure_pa: 0, oxygen: 0, liquid_m_y: 0, dust: 0,
  dust_tone: [.11, .105, .095], life: 0, bare_ky: 4000, flakes: .2 }
const patterns = [['granite', earth], ['gneiss', earth], ['limestone', earth], ['basalt', earth],
  ['sandstone', desert], ['anorthosite', moon]]
const seed = 0xface20fe

// One pass, one pipeline, all materials and resolutions. Inspect linear
// output before atlas quantization. The CPU reference uses the independent
// double-precision implementation checked against Rust in skin.test.mjs.
if (process.argv.includes('--gpu')) test('native recipes match the reference across rock, climate, seed and texel scale', async t => {
  const data = await withGPU(async ({ patterns, seed }) => {
    const { device, read } = window.fixture
    const { known } = await import('/src/sandbox/genesis/skin.ts')
    const { stoneSkin, rockBytes, rockPatterns } = await import('/src/sandbox/genesis/skin.wgsl.ts')
    const table = rockPatterns(device, patterns.map(([name, air]) => ({ make: known[name], air })), seed)
    const targets = [0, 1].map(() => device.createTexture({
      size: [32, 32 * patterns.length], format: 'rgba32float',
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
    }))
    try {
      const module = device.createShaderModule({ label: 'Rock reference grid', code: stoneSkin + `
        @vertex fn screen(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
          return vec4f(vec2f(f32(i & 1u), f32(i >> 1u)) * 4. - 1., 0., 1.);
        }
        struct Output { @location(0) colour: vec4f, @location(1) relief: vec4f }
        @fragment fn sampleRock(@builtin(position) pixel: vec4f) -> Output {
          let i = u32(pixel.x);
          let j = u32(pixel.y) % 32u;
          let fine = vec4f(.0003, .002, .01, .1)[i % 4u];
          let origin = select(vec3i(0), vec3i(120, -40, 260), j >= 16u);
          let x = (f32(i) + .25) * .0137;
          let y = (f32(j) + .5) * .0119;
          let n = vec3f(.48, .36, .8);
          let at = Place(origin, vec3f(x, y, .31 * x - .2 * y + 1.7), y + .1 * x, n,
            .8, .5 + y, .2, 1. - .5 * f32((i >> 2u) & 1u), f32(j & 1u) * .7,
            f32((j >> 1u) & 1u) * .004, .3, fine);
          let f = form(at);
          return Output(paint(at, f), vec4f(f.h, bare(i, n), vec2f(piece(rock.key ^ j).xz)));
        }` })
      const layout = device.createBindGroupLayout({ entries: [{ binding: 2, visibility: GPUShaderStage.FRAGMENT,
        buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: rockBytes } }] })
      const group = device.createBindGroup({ layout, entries: [{ binding: 2, resource: table.resource }] })
      const pipeline = await device.createRenderPipelineAsync({
        layout: device.createPipelineLayout({ bindGroupLayouts: [layout] }),
        vertex: { module, entryPoint: 'screen' },
        fragment: { module, entryPoint: 'sampleRock', targets: targets.map(t => ({ format: t.format })) },
      })
      const commands = device.createCommandEncoder()
      const pass = commands.beginRenderPass({ colorAttachments: targets.map(t => ({
        view: t.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0],
      })) })
      pass.setPipeline(pipeline)
      for (let i = 0; i < patterns.length; i++) {
        pass.setViewport(0, i * 32, 32, 32, 0, 1)
        pass.setBindGroup(0, group, [table.stride * i])
        pass.draw(3)
      }
      pass.end()
      device.queue.submit([commands.finish()])
      return await Promise.all(targets.map(async target => Array.from(await read(target))))
    } finally {
      table.resource.buffer.destroy()
      for (const target of targets) target.destroy()
    }
  }, { patterns, seed }, { flight: false, timeout: 240000 })
  const [colour, relief] = data
  const n = [.48, .36, .8]
  for (const [r, [name, air]] of patterns.entries()) {
    const key = sub(seed, r), make = known[name], w = weather(air, make)
    const heights = [], channels = []
    for (let index = 0; index < 1024; index++) {
      const i = index % 32, j = index >> 5, base = (1024 * r + index) * 4
      const x = (i + .25) * .0137, y = (j + .5) * .0119
      const local = [x, y, .31 * x - .2 * y + 1.7]
      const p = j < 16 ? local : local.map((v, k) => v + [120, -40, 260][k])
      const at = { p, n, bed: y + .1 * x, open: .8, drop: .5 + y, edge: .2, age: 1 - .5 * ((i >> 2) & 1),
        wet: (j & 1) * .7, dust_m: ((j >> 1) & 1) * .004, coarse: .3, fine: Math.fround([.0003, .002, .01, .1][i % 4]) }
      const f = form(key, make, w, at), c = paint(key, make, w, at, f)
      const origin = piece(key ^ j)
      assert.equal(relief[base + 2], origin[0])
      assert.equal(relief[base + 3], origin[2])
      assert.ok(Math.abs(relief[base + 1] - bare(i, n)) < .0001)
      heights.push(Math.abs(relief[base] - f.h))
      channels.push(Math.max(...[...c.tone, c.rough].map((v, channel) => Math.abs(v - colour[base + channel]))))
    }
    const p99 = samples => samples.sort((a, b) => a - b)[Math.floor(.99 * samples.length)]
    const error = { name, colourAndRoughnessP99: p99(channels), heightP99Microns: p99(heights) * 1e6 }
    t.diagnostic(JSON.stringify(error))
    assert.ok(heights.every(Number.isFinite) && channels.every(Number.isFinite))
    assert.ok(error.colourAndRoughnessP99 < .01 && error.heightP99Microns < 100, name)
  }
})
