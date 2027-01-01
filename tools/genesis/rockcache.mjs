// node tools/genesis/rockcache.mjs [OUT.png] [SIZE]
// Compare geometry, the flight atlas and a full per-pixel procedural skin.
import { writeFileSync } from 'node:fs'
import { withGPU } from '../../apps/web/tests/gpu-fixture.mjs'

const out = process.argv[2], size = Number(process.argv[3] ?? 480)
if (!Number.isSafeInteger(size) || size <= 0) throw Error('Expected integer picture size')
const got = await withGPU(compare, { size }, { executablePath:process.env.CHROME })
if (out) writeFileSync(out,Buffer.from(got.png.split(',')[1],'base64'))
delete got.png
console.log(got)
if (got.empty > .001 || !got.pixelsCompared) throw Error('Rock cache is empty or contains holes')

async function compare({ size }) {
  const [{ rockCache }, s, { rockPatterns, stoneSkin }, { rockPatch }] = await Promise.all([
    import('/src/sandbox/genesis/rockcache.ts'),
    import('/src/sandbox/genesis/skin.ts'),
    import('/src/sandbox/genesis/skin.wgsl.ts'),
    import('/src/sandbox/genesis/rockcache.wgsl.ts'),
  ])
  const { engine, device } = window.fixture
  const earth = { pressure_pa: 101325, oxygen: 1, liquid_m_y: 0.6, dust: 0.1, dust_tone: [0.36, 0.28, 0.19], life: 1, bare_ky: 12, flakes: 0.5 }
  const rocks = ['granite', 'limestone', 'sandstone'].map((n) => ({ make: s.known[n], air: earth }))
  // Boulders split along random planes, for want of the real ones here.
  const spots = [[-0.75, 0.1, 0.62, 0], [0.8, 0.35, 0.5, 1], [0.1, -0.85, 0.36, 2]], n = 40
  const v = [], idx = [], stones = [], table = new Float32Array(spots.length * 24)
  spots.forEach(([x, z, half, rock], k) => {
    const box = [half, half * 0.72, half * 0.85], first = idx.length, pts = []
    const planes = Array.from({ length: 22 }, (_, i) => {
      function random(j) {
        const q = Math.sin((i + 1) * 127.1 + j * 311.7 + k * 74.7) * 43758.5453
        return q - Math.floor(q)
      }
      const y = random(1) * 2 - 1, w = random(2) * 6.2832, e = Math.sqrt(1 - y * y)
      return [e * Math.cos(w), y, e * Math.sin(w), 0.72 + 0.28 * random(3)]
    })
    function shape(d) {
      const l = Math.hypot(...d), u = d.map(c => c / l)
      let sum = 0
      for (const p of planes) {
        const alignment = Math.max(0.05, u[0] * p[0] + u[1] * p[1] + u[2] * p[2])
        sum += Math.exp(-28 * Math.min(1.3, p[3] / alignment))
      }
      const r = -Math.log(sum) / 28
      return u.map(c => Math.max(-1, Math.min(1, c * r)))
    }
    const point = new Map()
    function at(p) {
      const id = p.join()
      if (!point.has(id)) {
        point.set(id, pts.length)
        pts.push({ p: shape(p), n: [0, 0, 0] })
      }
      return point.get(id)
    }
    const tris = []
    for (let a = 0; a < 3; a++) for (const g of [1, -1]) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const q = (u, w) => { const p = [0, 0, 0]; p[a] = g; p[(a + 1) % 3] = (u / n) * 2 - 1; p[(a + 2) % 3] = (w / n) * 2 - 1; return at(p) }
      const c = [q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)]
      tris.push(g > 0 ? [c[0], c[1], c[2]] : [c[0], c[2], c[1]], g > 0 ? [c[0], c[2], c[3]] : [c[0], c[3], c[2]])
    }
    const made = new Map()
    const flat = tris.map(t => {
      const [A, B, C] = t.map(i => pts[i].p.map((c, a) => c * box[a]))
      const u = B.map((c, a) => c - A[a]), w = C.map((c, a) => c - A[a])
      const m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
      for (const i of t) m.forEach((c, a) => (pts[i].n[a] += c))
      return m
    })
    tris.forEach((t, f) => {
      const m = flat[f]
      const a = [0, 1, 2].reduce((b, c) => Math.abs(m[c]) > Math.abs(m[b]) ? c : b)
      const side = 2 * a + (m[a] < 0 ? 1 : 0)
      for (const i of t) {
        const id = i * 6 + side
        if (!made.has(id)) {
          made.set(id, v.length)
          v.push([pts[i], k, side])
        }
        idx.push(made.get(id))
      }
    })
    const turn = [0, Math.sin(0.4 + k), 0, Math.cos(0.4 + k)]
    table.set([x, box[1] * 0.8, z, half, ...turn, 1234 + 77 * k, 99 + k, rock, half * 2, 0, 0, 0, 0, 0, 0, 0, 0, ...box, 0], k * 24)
    stones.push({ first, count: idx.length - first, rock, box, turn, centre: [x, box[1] * 0.8, z] })
  })
  const data = new DataView(new ArrayBuffer(v.length * 16))
  v.forEach(([q, k, side], i) => {
    const length = Math.hypot(...q.n)
    q.p.forEach((c, a) => data.setInt16(i * 16 + a * 2, Math.round(c * 32767), true))
    data.setUint16(i * 16 + 6, k, true)
    q.n.forEach((c, a) => data.setInt8(i * 16 + 8 + a, Math.round((c / length) * 127)))
    data.setUint8(i * 16 + 11, side)
  })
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
  for (;;) {
    const n = cache.frame(seen)
    if (!n) break
    frames++
    texels += n
    const ready = h => h.shown && !(h.faces & ~h.shown.ready)
    if (!first && [...cache.plan.held.values()].every(ready)) first = frames
    if (frames > 2000) throw Error('Rock cache never filled')
  }
  await device.queue.onSubmittedWorkDone()
  const fill = performance.now() - t0
  // The three views share the camera, packed data, depth test and tone map.
  const vec = values => 'vec3f(' + values.map(v => v.toFixed(7)).join(', ') + ')'
  const corner = `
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
`
  const vertex = device.createShaderModule({ code: `
@group(0) @binding(0) var stones: texture_2d<f32>;
@group(0) @binding(1) var patches: texture_2d<f32>;
${corner}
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
  const recipes = rockPatterns(device,rocks,5)
  const groupLayout = device.createBindGroupLayout({ entries: [
    ...[0,1].map(binding => ({
      binding, visibility: GPUShaderStage.VERTEX, texture: { sampleType:'unfilterable-float' },
    })),
    { binding:2, visibility:GPUShaderStage.FRAGMENT,
      buffer:{ type:'uniform', hasDynamicOffset:true, minBindingSize:recipes.resource.size } },
    ...[3,4].map(binding => ({binding, visibility:GPUShaderStage.FRAGMENT, texture:{}})),
    ...[5,6].map(binding => ({binding, visibility:GPUShaderStage.FRAGMENT, sampler:{}})),
  ] })
  const sampler = device.createSampler({minFilter:'linear',magFilter:'linear'})
  const group = device.createBindGroup({ layout:groupLayout, entries:[
    {binding:0, resource:t.createView()},
    {binding:1, resource:patches.createView()},
    {binding:2, resource:recipes.resource},
    {binding:3, resource:cache.tone.createView()},
    {binding:4, resource:cache.form.createView()},
    {binding:5, resource:sampler},
    {binding:6, resource:sampler},
  ] })
  const layout = device.createPipelineLayout({ bindGroupLayouts: [groupLayout] })
  const colour = device.createTexture({
    size: [size, size], format: 'rgba8unorm',
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
  })
  const depth = device.createTexture({
    size: [size, size], format: 'depth24plus', usage: GPUTextureUsage.RENDER_ATTACHMENT,
  })
  const light = `
fn shade(t:vec3f, n:vec3f) -> vec4f {
  let sun = normalize(vec3f(-.5,.6,-.55));
  let c = t*(max(dot(n,sun),0.)*vec3f(3.1,2.8,2.35) + (.6 + .4*n.y)*vec3f(.4,.5,.68))*.5;
  return vec4f(pow(saturate(c*(2.51*c + .03)/(c*(2.43*c + .59) + .14)),vec3f(1./2.2)),1.);
}`
  function program(name,source) {
    const code = corner + light + source
    return device.createRenderPipelineAsync({
      label:name, layout,
      vertex: { module:vertex, buffers:[{ arrayStride:16, attributes:[
        {shaderLocation:0,offset:0,format:'uint16x4'},
        {shaderLocation:1,offset:8,format:'uint8x4'},
      ] }] },
      fragment:{module:device.createShaderModule({label:name,code}), targets:[{format:colour.format}]},
      depthStencil:{format:depth.format,depthCompare:'less',depthWriteEnabled:true},
    })
  }
  const smooth = program('Bare geometry',`
@fragment fn main(v:Corner) -> @location(0) vec4f {
  return shade(vec3f(.3),spin(v.turn,normalize(v.normal)));
}`)
  const cached = program('Flight atlas',`
@group(0) @binding(3) var rock_tone: texture_2d<f32>;
@group(0) @binding(4) var rock_form: texture_2d<f32>;
@group(0) @binding(5) var rock_toneSampler: sampler;
@group(0) @binding(6) var rock_formSampler: sampler;
${rockPatch}
@fragment fn main(v:Corner) -> @location(0) vec4f {
  let side = u32(v.side);
  let axis = side >> 1u;
  let point = vec2f(v.local[(axis + 1u)%3u],v.local[(axis + 2u)%3u]);
  let pixel = (point*.5 + .5)*(v.sheet.z - 2.);
  let dx = dpdx(pixel);
  let dy = dpdy(pixel);
  if (v.sheet.z <= 0. || ((u32(v.sheet.w) >> side) & 1u) == 0u) { return vec4f(1.,0.,1.,1.); }
  let r = rockPatch(side,v.sheet,normalize(v.normal),pixel,select(dy,dx,dot(dx,dx)>dot(dy,dy)));
  return shade(r.tint.rgb,spin(v.turn,r.normal));
}`)
  const full = program('Full procedural surface',`
${stoneSkin}
@fragment fn main(v:Corner) -> @location(0) vec4f {
  let n = normalize(v.normal);
  let w = spin(v.turn,n);
  let p = v.local*v.box.xyz;
  let name = u32(v.name.x) | (u32(v.name.y) << 16u);
  let org = piece(name);
  let u = normalize(cross(n,select(vec3f(0.,1.,0.),vec3f(1.,0.,0.),abs(n.y)>.9)));
  let across = cross(n,u);
  let fine = max(length(dpdx(p)),length(dpdy(p)));
  let open = (.35 + .65*rise(w.y,-.7,.6))*(.4 + .6*rise(v.world.y,0.,.25));
  let dust = .002*(1. - rise(v.world.y,0.,.4));
  let at = Place(org,p,p.y + f32(org.y),w,open,25.,.2,bare(name,n),0.,dust,clamp(.16*v.centre.w,.01,1.1),fine);
  let f = form(at);
  var e = at;
  e.p += u*fine;
  e.bed += u.y*fine;
  let a = form(e).h;
  e = at;
  e.p += across*fine;
  e.bed += across.y*fine;
  let b = form(e).h;
  let normal = normalize(n - u*(a - f.h)/fine - across*(b - f.h)/fine);
  return shade(paint(at,f).rgb,spin(v.turn,normal));
}`)
  const sets = await Promise.all([smooth,cached,full])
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
    pass.setPipeline(pipeline)
    for (const o of stones) {
      pass.setBindGroup(0,group,[o.rock*recipes.stride])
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
  recipes.resource.buffer.destroy()
  return {
    card, compiled, cells, pixels: seen.map(x => Math.round(x.pixels)), first, frames, texels, fill,
    times, pixelsCompared: count / 3, off: sum / count, bias: bias / count, empty: holes / (count / 3),
    png: result.toDataURL('image/png'),
  }
}
