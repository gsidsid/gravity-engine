// node tools/genesis/rockcache.mjs [OUT.png] [SIZE]
// Three views of identical stones. Compare the game cache with the full
// procedural skin per pixel. The first panel shows just the geometry.
// Use the application's local WASM compilers and WebGPU startup policy.
import { webGPUArgs } from '../../apps/web/scripts/gpu-observer.mjs'
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = fileURLToPath(new URL('../../apps/web/', import.meta.url))
const require = createRequire(new URL('../../apps/web/package.json', import.meta.url))
const { createServer } = await import(pathToFileURL(require.resolve('vite')).href)
const { chromium } = require('playwright')
const out = process.argv[2], size = Number(process.argv[3] ?? 480)
if (!Number.isSafeInteger(size) || size <= 0) throw Error('Expected integer picture size')
const server = await createServer({
  root, configFile: false, logLevel: 'error',
  server: { host: '127.0.0.1', port: 0, hmr: false },
  plugins: [{
    name: 'stone-comparison',
    configureServer(vite) {
      vite.middlewares.use('/compare', (_req, res) => {
        res.setHeader('Content-Type', 'text/html')
        res.end('<canvas></canvas>')
      })
    },
  }],
})
let browser
try {
  await server.listen()
  browser = await chromium.launch({
    channel: 'chromium',
    ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}),
    args: webGPUArgs(),
  })
  const page = await browser.newPage()
  page.on('pageerror', (e) => console.error('page:', e.message))
  await page.goto(server.resolvedUrls.local[0] + 'compare')
  const got = await page.evaluate(compare, { size })
  if (out) writeFileSync(out, Buffer.from(got.png.split(',')[1], 'base64'))
  delete got.png
  console.log(got)
  if (got.empty > 0.001 || !got.pixelsCompared) throw Error('Rock cache is empty or contains holes')
} finally {
  await browser?.close()
  await server.close()
}

async function compare({ size }) {
  const [{ rockCache, rock_patch_glsl }, s, { skin_glsl, constants }, { startGPU }, { compile }] =
    await Promise.all([
      import('/src/sandbox/genesis/rockcache.ts'),
      import('/src/sandbox/genesis/skin.ts'),
      import('/src/sandbox/genesis/skin.glsl.ts'),
      import('/src/gpu/device.ts'),
      import('/src/gpu/shader.ts'),
    ])
  const canvas = document.querySelector('canvas')
  canvas.width = canvas.height = size
  const engine = await startGPU(canvas, { flight: true })
  const device = engine._device
  const errors = []
  device.addEventListener('uncapturederror', e => errors.push(e.error.message))
  device.pushErrorScope('validation')
  const earth = { pressure_pa: 101325, oxygen: 1, liquid_m_y: 0.6, dust: 0.1, dust_tone: [0.36, 0.28, 0.19], life: 1, bare_ky: 12, flakes: 0.5 }
  const rocks = ['granite', 'limestone', 'sandstone'].map((n) => ({ make: s.known[n], air: earth }))
  // Boulders split along random planes, for want of the real ones here.
  const spots = [[-0.75, 0.1, 0.62, 0], [0.8, 0.35, 0.5, 1], [0.1, -0.85, 0.36, 2]], n = 40
  const v = [], idx = [], stones = [], table = new Float32Array(spots.length * 24)
  spots.forEach(([x, z, half, rock], k) => {
    const box = [half, half * 0.72, half * 0.85], first = idx.length, pts = []
    const planes = Array.from({ length: 22 }, (_, i) => { const r = (j) => { const q = Math.sin((i + 1) * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return q - Math.floor(q) }, y = r(1) * 2 - 1, w = r(2) * 6.2832, e = Math.sqrt(1 - y * y); return [e * Math.cos(w), y, e * Math.sin(w), 0.72 + 0.28 * r(3)] })
    const shape = (d) => { const l = Math.hypot(...d), u = d.map((c) => c / l); let r = 0; for (const p of planes) r += Math.exp(-28 * Math.min(1.3, p[3] / Math.max(0.05, u[0] * p[0] + u[1] * p[1] + u[2] * p[2]))); r = -Math.log(r) / 28; return u.map((c) => Math.max(-1, Math.min(1, c * r))) }
    const point = new Map(), at = (p) => { const id = p.join(); if (!point.has(id)) { point.set(id, pts.length); pts.push({ p: shape(p), n: [0, 0, 0] }) } return point.get(id) }
    const tris = []
    for (let a = 0; a < 3; a++) for (const g of [1, -1]) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const q = (u, w) => { const p = [0, 0, 0]; p[a] = g; p[(a + 1) % 3] = (u / n) * 2 - 1; p[(a + 2) % 3] = (w / n) * 2 - 1; return at(p) }
      const c = [q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)]
      tris.push(g > 0 ? [c[0], c[1], c[2]] : [c[0], c[2], c[1]], g > 0 ? [c[0], c[2], c[3]] : [c[0], c[3], c[2]])
    }
    const made = new Map()
    const flat = tris.map((t) => { const [A, B, C] = t.map((i) => pts[i].p.map((c, a) => c * box[a])), u = B.map((c, a) => c - A[a]), w = C.map((c, a) => c - A[a]); const m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; for (const i of t) m.forEach((c, a) => (pts[i].n[a] += c)); return m })
    tris.forEach((t, f) => { const m = flat[f], a = [0, 1, 2].reduce((b, c) => (Math.abs(m[c]) > Math.abs(m[b]) ? c : b), 0), side = 2 * a + (m[a] < 0 ? 1 : 0); for (const i of t) { const id = i * 6 + side; if (!made.has(id)) { made.set(id, v.length); v.push([pts[i], k, side]) } idx.push(made.get(id)) } })
    const turn = [0, Math.sin(0.4 + k), 0, Math.cos(0.4 + k)]
    table.set([x, box[1] * 0.8, z, half, ...turn, 1234 + 77 * k, 99 + k, rock, half * 2, 0, 0, 0, 0, 0, 0, 0, 0, ...box, 0, 0, 0, 0, 0].slice(0, 24), k * 24)
    stones.push({ first, count: idx.length - first, rock, box, turn, centre: [x, box[1] * 0.8, z] })
  })
  const data = new DataView(new ArrayBuffer(v.length * 16))
  v.forEach(([q, k, side], i) => { const l = Math.hypot(...q.n); q.p.forEach((c, a) => data.setInt16(i * 16 + a * 2, Math.round(c * 32767), true)); data.setUint16(i * 16 + 6, k, true); q.n.forEach((c, a) => data.setInt8(i * 16 + 8 + a, Math.round((c / l) * 127))); data.setUint8(i * 16 + 11, side) })
  const upload = (bytes, usage) => {
    const buffer = device.createBuffer({ size: bytes.byteLength, usage: usage | GPUBufferUsage.COPY_DST })
    device.queue.writeBuffer(buffer, 0, bytes)
    return buffer
  }
  const vertices = upload(data, GPUBufferUsage.VERTEX)
  const indices = upload(new Uint32Array(idx), GPUBufferUsage.INDEX)
  const t = device.createTexture({
    size: [6, spots.length], format: 'rgba32float',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  })
  device.queue.writeTexture({ texture: t }, table, { bytesPerRow: 6 * 16 }, [6, spots.length])
  const from = performance.now()
  const cache = rockCache(engine, { rocks, seed: 5 })
  const patches = cache.add(1, { vertices, indices, table: t, stones })
  while (!cache.ready()) {
    if (performance.now() - from > 90000) throw Error('Timed out compiling stone pipelines')
    await new Promise(resolve => setTimeout(resolve, 10))
  }
  const compiled = performance.now() - from
  // Camera
  const sub = (a, b) => a.map((c, i) => c - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => a.map((c) => c / Math.hypot(...a))
  const eye = [0.2, 1.7, -3.1], fw = unit(sub([0, 0.2, -0.15], eye)), rt = unit(cross(fw, [0, 1, 0])), up = cross(rt, fw), f = 1 / Math.tan(0.36)
  const unspin = (q, w) => { const u = [-q[0], -q[1], -q[2]], c = cross(u, w), d = cross(u, c.map((x, i) => x + q[3] * w[i])); return w.map((x, i) => x + 2 * d[i]) }
  const seen = stones.map((o, k) => { const d = sub(o.centre, eye); return { tile: 1, stone: k, pixels: (2 * Math.max(...o.box) * f * size) / 2 / dot(d, fw), eye: unspin(o.turn, sub(eye, o.centre)) } })
  // Fill
  let frames = 0, texels = 0, first = 0
  const t0 = performance.now()
  for (;;) { const n = cache.frame(seen); if (!n) break; frames++; texels += n; if (!first && [...cache.plan.held.values()].every((h) => h.shown && !(h.faces & ~h.shown.ready))) first = frames; if (frames > 2000) throw new Error('never full') }
  await device.queue.onSubmittedWorkDone()
  const fill = performance.now() - t0
  // The three views share the camera, packed data, depth test and tone map.
  const vec = values => 'vec3f(' + values.map(v => v.toFixed(7)).join(', ') + ')'
  const vertex = device.createShaderModule({ code: `
@group(0) @binding(0) var stones: texture_2d<f32>;
@group(0) @binding(1) var patches: texture_2d<f32>;
struct Corner {
  @builtin(position) position: vec4f,
  @location(0) local: vec3f,
  @location(1) normal: vec3f,
  @location(2) world: vec3f,
  @location(3) @interpolate(flat) side: i32,
  @location(4) @interpolate(flat) sheet: vec4f,
  @location(5) @interpolate(flat) box: vec4f,
  @location(6) @interpolate(flat) turn: vec4f,
  @location(7) @interpolate(flat) name: vec4f,
  @location(8) @interpolate(flat) centre: vec4f,
}
fn spin(q: vec4f, v: vec3f) -> vec3f {
  return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v);
}
@vertex fn place(@location(0) point: vec4u, @location(1) facing: vec4u) -> Corner {
  var v: Corner;
  let row = i32(point.w);
  v.centre = textureLoad(stones, vec2i(0, row), 0);
  v.turn = textureLoad(stones, vec2i(1, row), 0);
  v.name = textureLoad(stones, vec2i(2, row), 0);
  v.box = textureLoad(stones, vec2i(5, row), 0);
  v.sheet = textureLoad(patches, vec2i(0, row), 0);
  v.local = max(vec3f(vec3i(point.xyz << vec3u(16u)) >> vec3u(16u)) / 32767., vec3f(-1.));
  v.normal = max(vec3f(vec3i(facing.xyz << vec3u(24u)) >> vec3u(24u)) / 127., vec3f(-1.));
  v.side = i32(facing.w);
  v.world = v.centre.xyz + spin(v.turn, v.local * v.box.xyz);
  let delta = v.world - ${vec(eye)};
  let z = dot(delta, ${vec(fw)});
  let xy = vec2f(dot(delta, ${vec(rt)}), dot(delta, ${vec(up)})) * ${f.toFixed(6)};
  v.position = vec4f(xy, z * 1.001 - 0.1, z);
  return v;
}` })
  const groupLayout = device.createBindGroupLayout({ entries: [
    ...[0, 1].map(binding => ({
      binding, visibility: GPUShaderStage.VERTEX, texture: { sampleType: 'unfilterable-float' },
    })),
    ...[2, 3].map(binding => ({ binding, visibility: GPUShaderStage.FRAGMENT, texture: {} })),
    { binding: 4, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
  ] })
  const group = device.createBindGroup({ layout: groupLayout, entries: [
    ...[t, patches, cache.tone, cache.form].map((texture, binding) => ({
      binding, resource: texture.createView(),
    })),
    { binding: 4, resource: device.createSampler({ minFilter: 'linear', magFilter: 'linear' }) },
  ] })
  const layout = device.createPipelineLayout({ bindGroupLayouts: [groupLayout] })
  const colour = device.createTexture({
    size: [size, size], format: 'rgba8unorm',
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
  })
  const depth = device.createTexture({
    size: [size, size], format: 'depth24plus', usage: GPUTextureUsage.RENDER_ATTACHMENT,
  })
  const light = `vec3 light(vec3 t, float rough, vec3 n) { vec3 s = normalize(vec3(-0.5, 0.6, -0.55)); vec3 c = t * (max(dot(n, s), 0.) * vec3(3.1, 2.8, 2.35) + (0.6 + 0.4 * n.y) * vec3(0.4, 0.5, 0.68)) * 0.5; return pow(clamp(c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14), 0., 1.), vec3(1. / 2.2)); }
vec3 spin(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }`
  const io = `
layout(location=0) in vec3 v_at;
layout(location=1) in vec3 v_n;
layout(location=2) in vec3 v_w;
layout(location=3) flat in int v_side;
layout(location=4) flat in vec4 v_patch;
layout(location=5) flat in vec4 v_box;
layout(location=6) flat in vec4 v_turn;
layout(location=7) flat in vec4 v_name;
layout(location=8) flat in vec4 v_c;
layout(location=0) out vec4 o;
`
  const program = async fs => {
    const code = await compile(engine, '#version 450\n' + fs, 'fragment')
    return device.createRenderPipelineAsync({
      layout,
      vertex: { module: vertex, buffers: [{ arrayStride: 16, attributes: [
        { shaderLocation: 0, offset: 0, format: 'uint16x4' },
        { shaderLocation: 1, offset: 8, format: 'uint8x4' },
      ] }] },
      fragment: { module: device.createShaderModule({ code }), targets: [{ format: colour.format }] },
      depthStencil: { format: depth.format, depthCompare: 'less', depthWriteEnabled: true },
    })
  }
  const cached = program(`
layout(set=0,binding=2) uniform texture2D cachedTone;
layout(set=0,binding=3) uniform texture2D cachedForm;
layout(set=0,binding=4) uniform sampler surfaceSampler;
#define rock_tone sampler2D(cachedTone, surfaceSampler)
#define rock_form sampler2D(cachedForm, surfaceSampler)
${io} ${light} ${rock_patch_glsl}
void main() {
  vec3 n = normalize(v_n);
  if (!rock_has(v_patch, v_side)) { o = vec4(1, 0, 1, 1); return; }
  RockPatch r = rock_patch(v_at, n, v_side, v_box.xyz, v_patch);
  o = vec4(light(r.tone, r.rough, spin(v_turn, r.normal)), 1);
}`)
  // The full skin, with the inputs that rockcache.ts uses.
  const full = rocks.map(({ make, air }, i) => program(skin_glsl + constants(make, s.weather(air, make)) + io + light + `
void main() { vec3 n = normalize(v_n), w = spin(v_turn, n), p = v_at * v_box.xyz; uint name = uint(v_name.x) | uint(v_name.y) << 16; ivec3 org = piece(name); float upw = v_w.y;
 vec3 u = normalize(cross(n, abs(n.y) > 0.9 ? vec3(1, 0, 0) : vec3(0, 1, 0))), v = cross(n, u); float fine = max(length(dFdx(p)), length(dFdy(p)));
 float open = (0.35 + 0.65 * rise(w.y, -0.7, 0.6)) * (0.4 + 0.6 * rise(upw, 0., 0.25)), dust = 0.002 * (1. - rise(upw, 0., 0.4));
 Place at = Place(org, p, p.y + float(org.y), w, open, 25., 0.2, bare(name, n), 0., dust, clamp(0.16 * v_c.w, 0.01, 1.1), fine); const uint k = ${s.sub(5, i)}u;
 Form f = form(k, rock, weather, at); Place e = at; e.p += u * fine; e.bed += u.y * fine; float a = form(k, rock, weather, e).h; e = at; e.p += v * fine; e.bed += v.y * fine; float b = form(k, rock, weather, e).h;
 vec4 c = paint(k, rock, weather, at, f); o = vec4(light(c.rgb, c.a, spin(v_turn, normalize(n - u * (a - f.h) / fine - v * (b - f.h) / fine))), 1); }`))
  const smooth = program(`precision highp float; ${io} ${light} void main() { o = vec4(light(vec3(0.3), 1., spin(v_turn, normalize(v_n))), 1); }`)
  const sets = await Promise.all([smooth, cached, Promise.all(full)])
  const bytesPerRow = Math.ceil(size * 4 / 256) * 256
  const read = device.createBuffer({
    size: bytesPerRow * size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
  })
  const result = document.createElement('canvas')
  result.width = size * sets.length
  result.height = size
  const ctx = result.getContext('2d')
  const pictures = [], times = []
  for (const pipeline of sets) {
    const start = performance.now()
    const encoder = device.createCommandEncoder()
    const pass = encoder.beginRenderPass({
      colorAttachments: [{
        view: colour.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0.62, 0.72, 0.84, 0],
      }],
      depthStencilAttachment: {
        view: depth.createView(), depthLoadOp: 'clear', depthStoreOp: 'discard', depthClearValue: 1,
      },
    })
    pass.setVertexBuffer(0, vertices)
    pass.setIndexBuffer(indices, 'uint32')
    pass.setBindGroup(0, group)
    for (const o of stones) {
      pass.setPipeline(Array.isArray(pipeline) ? pipeline[o.rock] : pipeline)
      pass.drawIndexed(o.count, 1, o.first)
    }
    pass.end()
    device.queue.submit([encoder.finish()])
    await device.queue.onSubmittedWorkDone()
    times.push(performance.now() - start)
    const copy = device.createCommandEncoder()
    copy.copyTextureToBuffer({ texture: colour }, { buffer: read, bytesPerRow }, [size, size])
    device.queue.submit([copy.finish()])
    await read.mapAsync(GPUMapMode.READ)
    const bytes = new Uint8Array(read.getMappedRange())
    const image = ctx.createImageData(size, size)
    for (let y = 0; y < size; y++) {
      image.data.set(bytes.subarray(y * bytesPerRow, y * bytesPerRow + size * 4), y * size * 4)
    }
    read.unmap()
    pictures.push(image.data.slice())
    for (let i = 3; i < image.data.length; i += 4) image.data[i] = 255
    ctx.putImageData(image, (pictures.length - 1) * size, 0)
  }
  const failed = await device.popErrorScope()
  if (failed) errors.push(failed.message)
  if (errors.length) throw Error(errors.join('\n'))
  const [, A, B] = pictures
  let sum = 0, bias = 0, count = 0, holes = 0
  for (let i = 0; i < A.length; i += 4) {
    if (!B[i + 3] && !A[i + 3]) continue
    if (A[i + 3] !== B[i + 3] || (A[i] === 255 && !A[i + 1] && A[i + 2] === 255)) holes++
    for (let c = 0; c < 3; c++) {
      sum += Math.abs(A[i + c] - B[i + c])
      bias += A[i + c] - B[i + c]
      count++
    }
  }
  const cells = [...cache.plan.held.values()].map(h => h.shown?.s)
  const info = device.adapterInfo
  const card = info ? [info.vendor, info.architecture, info.description].filter(Boolean).join(' ') : ''
  cache.dispose()
  for (const resource of [vertices, indices, t, depth, colour, read]) resource.destroy()
  engine.dispose()
  return {
    card, compiled, cells, pixels: seen.map(x => Math.round(x.pixels)), first, frames, texels, fill,
    times, pixelsCompared: count / 3, off: sum / count, bias: bias / count, empty: holes / (count / 3),
    png: result.toDataURL('image/png'),
  }
}
