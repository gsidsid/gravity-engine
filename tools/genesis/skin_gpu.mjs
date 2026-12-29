// node skin_gpu.mjs [WIDTH HEIGHT [ROCK]]: the rock skin on this machine's graphics
// card. Compares it with skin.ts and prints the time a full screen of it takes.
// CHROME=/path/to/browser picks a browser. Needs playwright.
import { withGPU } from '../../apps/web/tests/gpu-fixture.mjs'
const S = new URL('../../apps/web/src/sandbox/genesis/', import.meta.url).href
const s = await import(S + 'skin.ts'), { skin_glsl, constants } = await import(S + 'skin.glsl.ts')
const [W, H] = [Number(process.argv[2] ?? 1920), Number(process.argv[3] ?? 1080)]
const earth = { pressure_pa: 101325, oxygen: 1, liquid_m_y: 0.9, dust: 0.05, dust_tone: [0.36, 0.28, 0.19], life: 1, bare_ky: 8, flakes: 0.5 }
const desert = { ...earth, liquid_m_y: 0.12, dust: 0.4, dust_tone: [0.46, 0.3, 0.18], life: 0.35, bare_ky: 20 }
const moon = { pressure_pa: 0, oxygen: 0, liquid_m_y: 0, dust: 0, dust_tone: [0.11, 0.105, 0.095], life: 0, bare_ky: 4000, flakes: 0.2 }
const cases = [['granite', earth], ['gneiss', earth], ['limestone', earth], ['basalt', earth], ['sandstone', desert], ['anorthosite', moon]]
const only = process.argv[4]
const N = 64, fines = [0.0003, 0.002, 0.01, 0.1]
// A sloping plane, so that the whole range of p, n and bed is covered.
const point = (i, j, fine, o) => { const x = i * 0.0137, y = j * 0.0119; return { p: [x + o[0], y + o[1], 0.31 * x - 0.2 * y + 1.7 + o[2]], bed: y + 0.1 * x, n: [0.48, 0.36, 0.8], open: 0.8, drop: 0.5 + y, edge: 0.2, age: 1 - 0.5 * ((i >> 1) & 1), wet: (i & 1) * 0.7, dust_m: (j & 1) * 0.004, coarse: 0.3, fine } }
const head = '#version 450\n' + skin_glsl
const check = (m, w) => head + constants(m, w) + `
layout(set=0,binding=0,std140) uniform Params { ivec3 o; float fine; float seed; }; layout(location=0) out vec4 a; layout(location=1) out vec4 b;
void main() { ivec2 c = ivec2(gl_FragCoord.xy); float x = float(c.x) * 0.0137, y = float(c.y) * 0.0119;
 Place at = Place(o, vec3(x, y, 0.31 * x - 0.2 * y + 1.7), y + 0.1 * x, vec3(0.48, 0.36, 0.8), 0.8, 0.5 + y, 0.2, 1. - 0.5 * float((c.x >> 1) & 1), float(c.x & 1) * 0.7, float(c.y & 1) * 0.004, 0.3, fine);
 Form f = form(5u, rock, weather, at); a = paint(5u, rock, weather, at, f); b = vec4(f.h, bare(uint(c.x), vec3(0.48, 0.36, 0.8)), vec2(piece(uint(c.y)).xz)); }`
// As a game would: relief three times for the normal, colour once.
const timed = (m, w) => head + constants(m, w) + `
layout(set=0,binding=0,std140) uniform Params { ivec3 o; float fine; float seed; }; layout(location=0) out vec4 a;
void main() { vec2 c = gl_FragCoord.xy * fine; vec3 n = vec3(0.48, 0.36, 0.8), u = normalize(cross(vec3(0, 1, 0), n)), v = cross(n, u);
 Place at = Place(ivec3(0), u * c.x + v * c.y + seed, c.y, n, 0.8, 0.5 + c.y, 0.2, 1., 0., 0., 0.08, fine);
 Form f = form(5u, rock, weather, at); Place e = at; e.p += u * fine; e.bed += u.y * fine; float hx = form(5u, rock, weather, e).h; e = at; e.p += v * fine; e.bed += v.y * fine; float hy = form(5u, rock, weather, e).h;
 vec3 m = normalize(n - u * (hx - f.h) / fine - v * (hy - f.h) / fine); a = vec4(paint(5u, rock, weather, at, f).rgb * (0.2 + max(dot(m, vec3(-0.4, 0.7, 0.6)), 0.)), 1); }`
const selected = cases.filter(([name]) => !only || name === only)
if (!selected.length) throw Error('Unknown rock ' + only)
const runs = [...fines.map(f => [f, [0, 0, 0]]), [0.0003, [120, -40, 260]]]
const shaders = selected.map(([name, air]) => {
  const m = s.known[name], weather = s.weather(air, m)
  return { name, check: check(m, weather), timed: timed(m, weather) }
})
const { results, card } = await withGPU(async ({ shaders, runs, fines, W, H, N }) => {
  const { engine, device, read } = window.fixture
  const { compile } = await import('/src/gpu/shader.ts')
  const vertex = device.createShaderModule({ code: `
    @vertex fn screen(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
      let corner = vec2f(f32(i & 1u), f32(i >> 1u));
      return vec4f(corner * 4. - 1., 0., 1.);
    }` })
  const values = new ArrayBuffer(32)
  const ints = new Int32Array(values), floats = new Float32Array(values)
  const buffer = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
  const groupLayout = device.createBindGroupLayout({ entries: [
    { binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
  ] })
  const layout = device.createPipelineLayout({ bindGroupLayouts: [groupLayout] })
  const group = device.createBindGroup({ layout: groupLayout, entries: [{ binding: 0, resource: { buffer } }] })
  const target = (width, height, format) => device.createTexture({
    size: [width, height], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
  })
  const probe = [target(N, N, 'rgba32float'), target(N, N, 'rgba32float')]
  const image = [target(W, H, 'rgba8unorm')]
  async function build(label, source, outputs) {
    const module = device.createShaderModule({ label, code: await compile(engine, source, 'fragment') })
    const pipeline = await device.createRenderPipelineAsync({
      label, layout, vertex: { module: vertex },
      fragment: { module, targets: outputs.map(({ format }) => ({ format })) },
    })
    const colorAttachments = outputs.map(tex => ({
      view: tex.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0],
    }))
    return (fine, origin, seed) => {
      ints.set(origin)
      floats[3] = fine
      floats[4] = seed
      device.queue.writeBuffer(buffer, 0, values)
      const commands = device.createCommandEncoder()
      const pass = commands.beginRenderPass({ colorAttachments })
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, group)
      pass.draw(3)
      pass.end()
      device.queue.submit([commands.finish()])
    }
  }
  const results = []
  for (const item of shaders) {
    const start = performance.now()
    const inspect = await build(item.name + ' sample', item.check, probe)
    const got = []
    for (const [fine, origin] of runs) {
      inspect(fine, origin, 0)
      const sample = []
      for (const tex of probe) {
        const raw = await read(tex)
        sample.push(Array.from(raw.filter((_, q) => (q >> 2) % 3 === 0)))
      }
      got.push(sample)
    }
    const first = performance.now() - start
    const draw = await build(item.name + ' screen', item.timed, image)
    const ms = []
    for (const fine of fines) {
      const times = []
      for (let i = 0; i < 6; i++) {
        const start = performance.now()
        draw(fine, [0, 0, 0], i * .37)
        await device.queue.onSubmittedWorkDone()
        if (i) times.push(performance.now() - start)
      }
      ms.push(times.sort((a, b) => a - b)[2])
    }
    results.push({ got, first, ms })
  }
  for (const t of [...probe, ...image, buffer]) t.destroy()
  const info = device.adapterInfo
  const card = info ? [info.vendor, info.architecture, info.description].filter(Boolean).join(' ') : 'unknown'
  return { card, results }
}, { shaders, runs, fines, W, H, N }, { executablePath: process.env.CHROME, timeout: 600000 })

console.log('WebGPU', card, /swiftshader|llvmpipe/i.test(card) ? '(software rendering)' : '')
let bad = 0
for (const [index, [name, air]] of selected.entries()) {
  const m = s.known[name], w = s.weather(air, m), line = [name.padEnd(12)]
  const { got, first, ms } = results[index]
  let off = 0, stray = 0, count = 0, height = []
  runs.forEach(([fine, o], r) => { let q = 0; for (let t = 0; t < N * N; t += 3, q++) { const at = point(t % N, (t / N) | 0, Math.fround(fine), o), f = s.form(5, m, w, at), c = s.paint(5, m, w, at, f); const d = Math.max(...[0, 1, 2].map((k) => Math.abs(c.tone[k] - got[r][0][q * 4 + k]))); height.push(Math.abs(f.h - got[r][1][q * 4])); count++; const [i, j] = [t % N, (t / N) | 0], o2 = s.piece(j); if (!(Math.abs(s.bare(i, [0.48, 0.36, 0.8]) - got[r][1][q * 4 + 1]) < 1e-4 && o2[0] === got[r][1][q * 4 + 2] && o2[2] === got[r][1][q * 4 + 3])) stray++; if (!(d < 0.01)) off++ } })
  height.sort((a, b) => a - b)
  if (off / count > 0.01 || stray) bad++
  line.push(`colour off by over 0.01: ${((off / count) * 100).toFixed(2)}%`, `height error ${(height[count >> 1] * 1e6).toFixed(2)} um median, ${(height[(count * 0.99) | 0] * 1e6).toFixed(1)} um at 99%`)
  line.push(`first use ${(first / 1000).toFixed(1)} s`)
  console.log(line.join('  '), `  ${W}x${H} ms:`, ms.map((t, i) => `${fines[i] * 1000} mm ${t.toFixed(1)}`).join(', '))
}
if (bad) { console.error(`${bad} rocks differ from skin.ts`); process.exit(1) }
