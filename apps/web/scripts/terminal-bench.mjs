// Compare the production window vertex paths on a real alpine building.
// From apps/web, run node scripts/terminal-bench.mjs. This measures vertex
// work with timestamp queries and a 4x4 scissor. Flight needs its own test.
import assert from 'node:assert/strict'
import { parseArgs } from 'node:util'
import { withGPU } from '../tests/gpu-fixture.mjs'
import { createServer } from 'vite'
import { facesOf } from '../src/sandbox/light/rooms.ts'
import { surfaceOutputs } from '../src/sandbox/light/glsl.ts'
import { paneFragment, paneInputs, paneVertex, verticalPanes } from '../src/sandbox/renderer/profile.ts'

const { values } = parseArgs({ options: { samples: { type: 'string' }, copies: { type: 'string' } } })
const samples = Number(values.samples ?? 24)
const copies = Number(values.copies ?? 543)
assert(Number.isInteger(samples) && samples > 0 && samples <= 256)
assert(Number.isInteger(copies) && copies > 0 && copies <= 4096)

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: 'custom',
})
const load = name => server.ssrLoadModule('/src/sandbox/' + name + '.ts')
const [{ Works }, { prepareWorks }, { addressModel }, { finish }] = await Promise.all([
  load('port/kit'), load('port/prepared'), load('urban/models'), load('view/slices'),
]).finally(() => server.close())
const works = new Works()
addressModel(works, 'alpine', 39, 0, 0)
const { data } = finish(prepareWorks(works))
const { position, uv, indices } = data
const { faces, edges, rises } = facesOf(position, uv)
const packed = edges.slice()
assert(verticalPanes(uv, faces, packed, rises))
const result = await withGPU(async ({ position, edges, rises, packed, indices,
  paneInputs, paneVertex, paneFragment, surfaceOutputs, copies, samples }) => {
  const { device, engine, read } = window.fixture
  const { compile } = await import('/src/gpu/shader.ts')
  const width = 640, height = 640
  const turns = Math.max(copies, 8)
  const world = new Float32Array(turns * 16)
  for (let i = 0; i < turns; i++) {
    const a = i * 0.461, c = Math.cos(a), s = Math.sin(a)
    world.set([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0,
      (i * 1531) % 1023 - 344, i * 77, (i * 761) % 571, 1], 16 * i)
  }
  const ymin = position.reduce((q, v, i) => i % 3 === 1 ? Math.min(v, q) : q, Infinity)
  const ymax = position.reduce((q, v, i) => i % 3 === 1 ? Math.max(v, q) : q, -Infinity)
  const xz = position.reduce((q, v, i) => i % 3 !== 1 ? Math.max(Math.abs(v), q) : q, 0)
  const owned = []
  function buffer(array, usage = GPUBufferUsage.VERTEX) {
    const target = device.createBuffer({ size: array.byteLength, usage, mappedAtCreation: true })
    new Uint8Array(target.getMappedRange()).set(new Uint8Array(array.buffer, array.byteOffset, array.byteLength))
    target.unmap()
    owned.push(target)
    return target
  }
  const positions = buffer(new Float32Array(position)), matrices = buffer(world)
  const index = buffer(new Uint32Array(indices), GPUBufferUsage.INDEX)
  const framing = buffer(new Float32Array([.68 / xz, (ymin + ymax) / 2, 1.94 / (ymax - ymin), 0]), GPUBufferUsage.UNIFORM)
  const targets = Array.from({ length: 4 }, () => device.createTexture({
    size: [width, height], format: 'rgba8unorm',
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
  }))
  const attachments = targets.map(t => ({
    view: t.createView(), clearValue: [0, 0, 0, 0], loadOp: 'clear', storeOp: 'store',
  }))
  const layout = device.createBindGroupLayout({ entries: [
    { binding: 0, visibility: GPUShaderStage.VERTEX, buffer: { type: 'uniform' } },
  ] })
  const bind = device.createBindGroup({ layout, entries: [{ binding: 0, resource: { buffer: framing } }] })
  const pipelineLayout = device.createPipelineLayout({ bindGroupLayouts: [layout] })
  const location = { profilePane: 1, pane: 1, paneRise: 2, paneFace: 0, paneDirection: 1, paneAcross: 1, paneUp: 2 }
  async function module(stage, compact, source) {
    const body = source.replace(/attribute (vec\d) (\w+);/g,
      (_, type, name) => 'layout(location=' + location[name] + ') in ' + type + ' ' + name + ';')
      .replace(/flat varying (vec\d) ([\w, ]+);/g, (_, type, names) =>
        names.split(',').map(name => 'layout(location=' + location[name] + ') flat ' +
          (stage === 'vertex' ? 'out' : 'in') + ' ' + type + ' ' + name + ';').join('\n'))
    const text = '#version 450\n#define PANES\n#define THIN_INSTANCES\n' +
      (compact ? '#define PROFILE_PANES\n' : '') + body
    return device.createShaderModule({ code: await compile(engine, text, stage), label: 'Terminal ' + stage })
  }
  const layoutOf = (shaderLocation, size) => ({ arrayStride: 4 * size, attributes: [
    { shaderLocation, format: 'float32x' + size, offset: 0 },
  ] })
  const gpuTimer = device.features.has('timestamp-query')
  const queries = gpuTimer ? device.createQuerySet({ type: 'timestamp', count: 4 }) : undefined
  const resolved = gpuTimer && device.createBuffer({ size: 32, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC })
  const staging = gpuTimer && device.createBuffer({ size: 32, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ })
  async function setup(compact, deferred = false) {
    const vertex = await module('vertex', compact, paneInputs + `
      layout(location=0) in vec3 position;
      layout(location=3) in vec4 world0;
      layout(location=4) in vec4 world1;
      layout(location=5) in vec4 world2;
      layout(location=6) in vec4 world3;
      layout(set=0,binding=0,std140) uniform Camera { vec3 framing; };
      void main(){
        mat4 finalWorld=mat4(world0,world1,world2,world3);
        vec3 p=mat3(finalWorld)*position;
        gl_Position=vec4(p.x*framing.x,(p.y-framing.y)*framing.z,.5+.5*p.z*framing.x,1.);
        ${paneVertex}
      }`)
    const fragment = await module('fragment', compact, paneFragment + (deferred ? surfaceOutputs + `
      layout(location=0) out vec4 glow;
      void main(){
        vec3 n=normalize(vec3(.17,.26,.84)+.4*paneAcross+.2*paneUp);
        vec3 dx=dFdx(n),dy=dFdy(n);
        float rough=sqrt(sqrt(.02+min(.18,.25*(dot(dx,dx)+dot(dy,dy)))));
        if(any(greaterThanEqual(floatBitsToUint(abs(n)),uvec3(0x7f800000u))))rough=0.;
        bool paneLit=paneFace.y>0.;
        glow=vec4(paneLit?fract(paneFace.x*.03125):0.,.125,.25,1.);
        lumenSurface(n,vec3(.18,fract(paneFace.y*.07),fract(paneFace.z*.019)),
          rough,.3,.8,.9,paneLit?2.:1.,0.);
      }` : `
      layout(location=0) out vec4 result;
      void main(){
        if(paneFace.y==0.)discard;
        result=vec4(fract(paneFace.x*.03125),fract(paneFace.y*.07),fract(paneFace.z*.019),
                    .5+.25*dot(paneAcross+paneUp,vec3(.6,.2,.7)));
      }`))
    const data = [positions, buffer(new Float32Array(compact ? packed : edges))]
    const buffers = [layoutOf(0, 3), layoutOf(1, 4)]
    if (!compact) {
      data.push(buffer(new Float32Array(rises)))
      buffers.push(layoutOf(2, 3))
    }
    data.push(matrices)
    buffers.push({ arrayStride: 64, stepMode: 'instance',
      attributes: [0, 1, 2, 3].map(i => ({ shaderLocation: i + 3, offset: 16 * i, format: 'float32x4' })) })
    const colorAttachments = attachments.slice(0, deferred ? 4 : 1)
    const pipeline = await device.createRenderPipelineAsync({
      layout: pipelineLayout,
      vertex: { module: vertex, buffers },
      fragment: { module: fragment, targets: colorAttachments.map(() => ({ format: 'rgba8unorm' })) },
    })
    return (encoder, count, clock) => {
      const pass = encoder.beginRenderPass({ colorAttachments, timestampWrites: clock == null || !gpuTimer ? undefined : {
        querySet: queries, beginningOfPassWriteIndex: 2 * clock, endOfPassWriteIndex: 2 * clock + 1,
      } })
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, bind)
      data.forEach((b, i) => pass.setVertexBuffer(i, b))
      pass.setIndexBuffer(index, 'uint32')
      if (clock != null) pass.setScissorRect(0, 0, 4, 4)
      pass.drawIndexed(indices.length, count)
      pass.end()
    }
  }
  const draws = [await setup(false), await setup(true)]
  async function check(count, paths = draws, outputs = 1) {
    const images = []
    for (const draw of paths) {
      const encoder = device.createCommandEncoder()
      draw(encoder, count)
      device.queue.submit([encoder.finish()])
      images.push(await Promise.all(targets.slice(0, outputs).map(t => read(t))))
    }
    return images[0].map((a, target) => {
      const b = images[1][target]
      let lit = 0, delta = 0, changed = 0
      for (let i = 0; i < a.length; i++) {
        if (i % 4 === 3 && a[i]) lit++
        const d = Math.abs(a[i] - b[i])
        if (d) changed++
        delta = Math.max(d, delta)
        if (target === 2 && i % 4 === 3 && images[0][3][i] && (!a[i] || !b[i]))
          throw Error('A surface lost its roughness')
      }
      return { lit, delta, changed }
    })
  }
  const checks = [...await check(1), ...await check(4), ...await check(8)]
  const deferred = await check(8, [await setup(false, true), await setup(true, true)], 4)
  const ms = [[], []]
  // Each pair shares one command buffer. Discard the first warm-up pair.
  for (let i = -1; i < samples; i++) {
    const first = i & 1
    if (!gpuTimer) {
      // A browser can withhold timestamps for privacy. Report complete queue
      // latency separately, including submission and wakeup overhead.
      for (const j of [first, 1 - first]) {
        const encoder = device.createCommandEncoder()
        draws[j](encoder, copies, j)
        const commands = encoder.finish()
        const start = performance.now()
        device.queue.submit([commands])
        await device.queue.onSubmittedWorkDone()
        if (i >= 0) ms[j].push(performance.now() - start)
      }
      continue
    }
    const encoder = device.createCommandEncoder()
    for (const j of [first, 1 - first]) draws[j](encoder, copies, j)
    encoder.resolveQuerySet(queries, 0, 4, resolved, 0)
    encoder.copyBufferToBuffer(resolved, 0, staging, 0, 32)
    device.queue.submit([encoder.finish()])
    await staging.mapAsync(GPUMapMode.READ)
    const stamps = new BigUint64Array(staging.getMappedRange())
    for (let j = 0; j < 2; j++) {
      const elapsed = stamps[2 * j + 1] - stamps[2 * j]
      if (i >= 0 && elapsed >= 0n) ms[j].push(Number(elapsed) / 1e6)
    }
    staging.unmap()
  }
  for (const resource of [...targets, ...owned, queries, resolved, staging]) if (resource) resource.destroy()
  const median = data => data.sort((a, b) => a - b)[Math.floor(data.length / 2)] ?? null
  const info = device.adapterInfo
  return { triangles: copies * indices.length / 3, checks, deferred, timings: ms[0].length,
    adapter: { vendor: info.vendor, architecture: info.architecture, software: info.isFallbackAdapter },
    ...(gpuTimer
      ? { clock: 'gpu-timestamp', baselineMs: median(ms[0]), packedMs: median(ms[1]) }
      : { clock: 'queue-completion', baselineMs: null, packedMs: null,
          baselineQueueMs: median(ms[0]), packedQueueMs: median(ms[1]) }) }
}, { position: [...position], edges: [...edges], rises: [...rises], packed: [...packed],
  indices: [...indices], paneInputs, paneVertex, paneFragment, surfaceOutputs, copies, samples })
console.log(JSON.stringify(result))
assert.equal(result.timings, samples)
for (const check of [...result.checks, ...result.deferred]) assert(check.lit > 512 && check.delta <= 1)
