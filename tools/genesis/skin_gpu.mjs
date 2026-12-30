// node skin_gpu.mjs [WIDTH HEIGHT [ROCK]]: the rock skin on this machine's graphics
// card. Compares it with skin.ts and prints the time a full screen of it takes.
// CHROME=/path/to/browser picks a browser. Needs playwright.
import { withGPU } from '../../apps/web/tests/gpu-fixture.mjs'
const S = new URL('../../apps/web/src/sandbox/genesis/', import.meta.url).href
const s = await import(S + 'skin.ts')
const [W, H] = [Number(process.argv[2] ?? 1920), Number(process.argv[3] ?? 1080)]
if (![W, H].every(n => Number.isSafeInteger(n) && n > 0)) throw Error('Expected positive integer width and height')
const earth = { pressure_pa: 101325, oxygen: 1, liquid_m_y: 0.9, dust: 0.05, dust_tone: [0.36, 0.28, 0.19], life: 1, bare_ky: 8, flakes: 0.5 }
const desert = { ...earth, liquid_m_y: 0.12, dust: 0.4, dust_tone: [0.46, 0.3, 0.18], life: 0.35, bare_ky: 20 }
const moon = { pressure_pa: 0, oxygen: 0, liquid_m_y: 0, dust: 0, dust_tone: [0.11, 0.105, 0.095], life: 0, bare_ky: 4000, flakes: 0.2 }
const cases = [['granite', earth], ['gneiss', earth], ['limestone', earth], ['basalt', earth], ['sandstone', desert], ['anorthosite', moon]]
const only = process.argv[4]
const N = 64, fines = [0.0003, 0.002, 0.01, 0.1]
// A sloping plane, so that the whole range of p, n and bed is covered.
function point(i, j, fine, o) {
  const x = i * 0.0137, y = j * 0.0119
  return {
    p: [x + o[0], y + o[1], 0.31 * x - 0.2 * y + 1.7 + o[2]], bed: y + 0.1 * x,
    n: [0.48, 0.36, 0.8], open: 0.8, drop: 0.5 + y, edge: 0.2, age: 1 - 0.5 * ((i >> 1) & 1),
    wet: (i & 1) * 0.7, dust_m: (j & 1) * 0.004, coarse: 0.3, fine,
  }
}
const selected = cases.filter(([name]) => !only || name === only)
if (!selected.length) throw Error('Unknown rock ' + only)
const runs = [...fines.map(f => [f, [0, 0, 0]]), [0.0003, [120, -40, 260]]]
// Keep each rock's table index stable when running a single case.
const materials = cases.map(([name, air]) => ({ make: s.known[name], air }))
const indices = selected.map(item => cases.indexOf(item))
const { results, card } = await withGPU(async ({ materials, indices, runs, fines, W, H, N }) => {
  const { device, read } = window.fixture
  const { stoneSkin, rockPatterns } = await import('/src/sandbox/genesis/skin.wgsl.ts')
  const recipes = rockPatterns(device, materials, 5)
  const head = stoneSkin + `
struct View { origin:vec3i, fine:f32, seed:f32 }
@group(0) @binding(0) var<uniform> view:View;
`
  const check = head + `
struct Sample { @location(0) paint:vec4f, @location(1) details:vec4f }
@fragment fn main(@builtin(position) xy:vec4f) -> Sample {
  let c = vec2i(xy.xy);
  let x = f32(c.x)*.0137;
  let y = f32(c.y)*.0119;
  let z = .31*x - .2*y + 1.7;
  let n = vec3f(.48,.36,.8);
  let at = Place(view.origin,vec3f(x,y,z),y + .1*x,n,.8,.5 + y,.2,
    1. - .5*f32((c.x >> 1u) & 1),f32(c.x & 1)*.7,f32(c.y & 1)*.004,.3,view.fine);
  let f = form(at);
  let details = vec4f(f.h,bare(u32(c.x),n),vec2f(piece(u32(c.y)).xz));
  return Sample(paint(at,f),details);
}`
  const timed = head + `
@fragment fn main(@builtin(position) xy:vec4f) -> @location(0) vec4f {
  let fine = view.fine;
  let c = xy.xy*fine;
  let n = vec3f(.48,.36,.8);
  let u = normalize(cross(vec3f(0.,1.,0.),n));
  let v = cross(n,u);
  let at = Place(vec3i(0),u*c.x + v*c.y + view.seed,c.y,n,.8,.5 + c.y,.2,1.,0.,0.,.08,fine);
  let f = form(at);
  var e = at;
  e.p += u*fine;
  e.bed += u.y*fine;
  let hx = form(e).h;
  e = at;
  e.p += v*fine;
  e.bed += v.y*fine;
  let hy = form(e).h;
  let m = normalize(n - u*(hx - f.h)/fine - v*(hy - f.h)/fine);
  return vec4f(paint(at,f).rgb*(.2 + max(dot(m,vec3f(-.4,.7,.6)),0.)),1.);
}`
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
    { binding: 2, visibility: GPUShaderStage.FRAGMENT,
      buffer: { type:'uniform', hasDynamicOffset:true, minBindingSize:recipes.resource.size } },
  ] })
  const layout = device.createPipelineLayout({ bindGroupLayouts: [groupLayout] })
  const group = device.createBindGroup({ layout: groupLayout, entries: [
    { binding:0, resource:{buffer} }, { binding:2, resource:recipes.resource },
  ] })
  const target = (width, height, format) => device.createTexture({
    size: [width, height], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
  })
  const probe = [target(N, N, 'rgba32float'), target(N, N, 'rgba32float')]
  const image = [target(W, H, 'rgba8unorm')]
  async function build(label, source, outputs) {
    const module = device.createShaderModule({ label, code: source })
    const pipeline = await device.createRenderPipelineAsync({
      label, layout, vertex: { module: vertex },
      fragment: { module, targets: outputs.map(({ format }) => ({ format })) },
    })
    const colorAttachments = outputs.map(tex => ({
      view: tex.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0],
    }))
    return (rock, fine, origin, seed) => {
      ints.set(origin)
      floats[3] = fine
      floats[4] = seed
      device.queue.writeBuffer(buffer, 0, values)
      const commands = device.createCommandEncoder()
      const pass = commands.beginRenderPass({ colorAttachments })
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, group, [rock * recipes.stride])
      pass.draw(3)
      pass.end()
      device.queue.submit([commands.finish()])
    }
  }
  const results = []
  let inspect, draw
  for (const rock of indices) {
    const start = performance.now()
    inspect ??= await build('Rock samples', check, probe)
    const got = []
    for (const [fine, origin] of runs) {
      inspect(rock, fine, origin, 0)
      const sample = []
      for (const tex of probe) {
        const raw = await read(tex)
        sample.push(Array.from(raw.filter((_, q) => (q >> 2) % 3 === 0)))
      }
      got.push(sample)
    }
    const first = performance.now() - start
    draw ??= await build('Full procedural rock', timed, image)
    const ms = []
    for (const fine of fines) {
      const times = []
      for (let i = 0; i < 6; i++) {
        const start = performance.now()
        draw(rock, fine, [0, 0, 0], i * .37)
        await device.queue.onSubmittedWorkDone()
        if (i) times.push(performance.now() - start)
      }
      ms.push(times.sort((a, b) => a - b)[2])
    }
    results.push({ got, first, ms })
  }
  for (const t of [...probe, ...image, buffer, recipes.resource.buffer]) t.destroy()
  const info = device.adapterInfo
  const card = info ? [info.vendor, info.architecture, info.description].filter(Boolean).join(' ') : 'unknown'
  return { card, results }
}, { materials, indices, runs, fines, W, H, N }, { executablePath: process.env.CHROME, timeout: 600000 })

console.log('WebGPU', card, /swiftshader|llvmpipe/i.test(card) ? '(software rendering)' : '')
let bad = 0
for (const [index, [name, air]] of selected.entries()) {
  const m = s.known[name], w = s.weather(air, m), line = [name.padEnd(12)]
  const { got, first, ms } = results[index]
  const key = s.sub(5, indices[index])
  let off = 0, stray = 0
  const height = []
  for (const [r, [fine, origin]] of runs.entries()) {
    const [paint, details] = got[r]
    for (let t = 0, q = 0; t < N * N; t += 3, q += 4) {
      const i = t % N, j = (t / N) | 0
      const at = point(i, j, Math.fround(fine), origin)
      const form = s.form(key, m, w, at)
      const { tone } = s.paint(key, m, w, at, form)
      if (![0, 1, 2].every(k => Math.abs(tone[k] - paint[q + k]) < 0.01)) off++
      height.push(Math.abs(form.h - details[q]))
      const piece = s.piece(j)
      if (!(Math.abs(s.bare(i, at.n) - details[q + 1]) < 1e-4)
        || piece[0] !== details[q + 2] || piece[2] !== details[q + 3]) stray++
    }
  }
  const count = height.length
  height.sort((a, b) => a - b)
  if (!height.every(Number.isFinite) || off / count > 0.01 || stray) bad++
  line.push(`colour off by over 0.01: ${((off / count) * 100).toFixed(2)}%`, `height error ${(height[count >> 1] * 1e6).toFixed(2)} um median, ${(height[(count * 0.99) | 0] * 1e6).toFixed(1)} um at 99%`)
  line.push(`first use ${(first / 1000).toFixed(1)} s`)
  console.log(line.join('  '), `  ${W}x${H} ms:`, ms.map((t, i) => `${fines[i] * 1000} mm ${t.toFixed(1)}`).join(', '))
}
if (bad) { console.error(`${bad} rocks differ from skin.ts`); process.exit(1) }
