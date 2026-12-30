import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { pathGrid } from '../src/sandbox/light/pathGrid.ts'

const loader = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { openWeb } = await import('../src/sandbox/light/web.ts')
const { Pipeline } = await import('../src/sandbox/light/pipeline.ts').finally(() => loader.deregister())

function settlement(t, base = 180, vehicles = false) {
  const engine = new NullEngine(), scene = new Scene(engine), web = openWeb(scene)
  t.after(() => { web.dispose(); scene.dispose(); engine.dispose() })
  const city = new TransformNode('town', scene)
  const port = new TransformNode('terminal', scene)
  web.aboveSeaLevel(city, base)
  function place(parent, ...locations) {
    const mesh = new TransformNode('platform', scene)
    mesh.parent = parent
    mesh.getVerticesData = () => [0, 0, 0, 0, 0, 1, 1, 0, 0]
    mesh.getIndices = () => [0, 1, 2]
    const poses = new Float32Array(locations.length * 16)
    locations.forEach(([x, y], i) => Matrix.Translation(x, y, 0).copyToArray(poses, i * 16))
    if (parent) web.fix(mesh, poses, () => {})
    else web.follow(mesh, poses, () => locations.length, () => {})
  }
  // Interleave both frames. Two of the roofs overlap in the chart.
  place(city, [0, base + 2], [10000, base + 2])
  place(port, [0, 3], [4, 5])
  place(city, [-300, base - 250])
  place(port, [-2, -4])
  if (vehicles) place(null, [8, 7], [4.5, 14])
  web.deckHeight = base
  assert.ok(web.update(Infinity))
  return { web, engine, city, port }
}

function trace(web) {
  let uniforms
  const noop = () => {}, stop = new Error('first dispatch')
  const light = { asArray: () => [0, 0, 0] }
  const pipeline = Object.assign(Object.create(Pipeline.prototype), {
    drawing: true, lit: false, count: 0, frame: { sun: light, sunward: light }, web,
    grid: pathGrid(0), scene: { activeCamera: { getWorldMatrix: Matrix.Identity } },
    images: { current: { main: { textures: [] }, past: [{}, {}] } }, engine: { getRenderingCanvas: noop },
    rain: noop, charts: noop,
    paths: { run({ rays }) {
      const b = Array.from(rays.terminalBounds ?? [])
      uniforms = { ...rays, terminalLow: b.slice(0, 3), terminalHigh: b.slice(3, 6) }
      throw stop
    } },
  })
  assert.throws(() => pipeline.light(), e => e === stop)
  return uniforms
}

test('dropped dock, zero-datum city and removal leave physical maps and packs stable during flight', t => {
  for (const base of [0, 180]) {
    const { web, engine, city } = settlement(t, base)
    const before = web.data.slice(), revision = web.staticRevision
    const uploads = t.mock.method(engine, 'updateTextureData')
    const classes = new Map()
    for (let i = (web.root - 6 * 4) * 4; i < web.root * 4; i += 16)
      classes.set(-web.data[i + 7] || 0, web.data[i + 14])
    assert.deepEqual(classes, new Map([[2, 1], [-250, 1], [3, -1], [5, -1], [-4, -1]]))
    for (const drop of [0, 8, 29.125, 50, 0]) {
      web.deckHeight = base - drop
      assert.ok(web.update())
      const u = trace(web)
      assert.equal(u.streetRise, drop)
      if (drop) {
        assert.deepEqual(u.terminalLow, [-2, -4, 0])
        assert.deepEqual(u.terminalHigh, [5, 5, 1])
      }
      assert.equal(web.staticRevision, revision)
      assert.deepEqual(web.data, before)
    }
    assert.equal(uploads.mock.callCount(), 0)
    city.dispose()
    web.deckHeight = base - 8
    assert.ok(web.update(Infinity))
    assert.equal(trace(web).streetRise, 0)
  }
})

// GRAVITY_BROWSER=chromium node tests/street-rays.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('closest and shadow rays meet each roof exactly once across both frames', async t => {
    const { withGPU } = await import('./gpu-fixture.mjs')
    const { web } = settlement(t, 180, true)
    web.deckHeight -= 8
    const u = trace(web)
    // Send the packed static tree and the occupied parts of the moving rows.
    const data = Array.from(web.data.subarray(2048 * 8 * 4))
    const live = [0, 4].map(row => Array.from(web.data.subarray(row * 8192, row * 8192 + 32)))
    const hits = await withGPU(async ({ data, live, u }) => {
      const { device, Matrix } = window.fixture
      const { rayFields, viewRays } = await import('/src/sandbox/light/rays.wgsl.ts')
      const { rayFloats, writeRayFields } = await import('/src/sandbox/light/rays.ts')
      const rows = new Float32Array(2048 * 8 * 4 + data.length)
      rows.set(data, 2048 * 8 * 4)
      rows.set(live[0])
      rows.set(live[1], 2048 * 4 * 4)
      const size = [2048, rows.length / 8192]
      const web = device.createTexture({ size, format: 'rgba32float',
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST })
      device.queue.writeTexture({ texture: web }, rows, { bytesPerRow: 2048 * 16 }, size)
      const module = device.createShaderModule({ code: `
        struct Camera { ${rayFields} }
        @group(0) @binding(0) var<uniform> camera: Camera;
        @group(0) @binding(1) var web: texture_2d<f32>;
        @group(0) @binding(2) var<storage, read_write> hits: array<vec4f>;
        @group(0) @binding(3) var roof: texture_2d<f32>;
        @group(0) @binding(4) var sunMap: texture_2d<f32>;
        ${viewRays}
        @compute @workgroup_size(13)
        fn probe(@builtin(global_invocation_id) id: vec3u) {
          let i = id.x;
          // 6–7 skip the town during handoff. 8–10 visit overlapping faces in both orders.
          // 11–12 are the body and glass on a curved street 10 km out.
          let x = array<f32,13>(0.,0.,4.,10000.,30.,10000.,8.,0.,8.,4.4,4.4,10000.,10000.)[i];
          let fixed = i != 6 && i != 7;
          let up = i == 1 || i == 10;
          var p = vec3f(x + .25, select(16., 0., up), .25);
          let d = vec3f(0., select(-1., 1., up), 0.);
          if (i == 3 || i >= 11) { p.y -= dot(p.xz, p.xz) * camera.chartBend; }
          let code = select(select(1, 9, i == 5), 249 + i32(i) - 11, i >= 11);
          let o = rayOrigin(p, p, code, fixed);
          let h = castRay(o, d, 20., fixed);
          hits[i] = vec4f(select(255., h.t, h.solid >= 0),
            255. * f32(blocked(o, d, 2.5, fixed)), 255. * f32(blocked(o, d, 8., fixed)), 1.);
        }` })
      const pipeline = await device.createComputePipelineAsync({ layout: 'auto', compute: { module, entryPoint: 'probe' } })
      const uniforms = device.createBuffer({ size: rayFloats * 4, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.UNIFORM })
      const out = device.createBuffer({ size: 13 * 16, usage: GPUBufferUsage.COPY_SRC | GPUBufferUsage.STORAGE })
      const copy = device.createBuffer({ size: out.size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ })
      const group = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [
        { binding: 0, resource: { buffer: uniforms } }, { binding: 1, resource: web.createView() },
        { binding: 2, resource: { buffer: out } },
      ] })
      async function draw(chartBend, streetRise) {
        const info = new Float32Array(rayFloats)
        writeRayFields(info, 0, { ...u, toSite: Matrix.Identity(), plan: [0, 0, 1, 1],
          terminalBounds: [...u.terminalLow, ...u.terminalHigh], portShare: 1, streetRise, chartBend })
        device.queue.writeBuffer(uniforms, 0, info)
        const commands = device.createCommandEncoder()
        const pass = commands.beginComputePass()
        pass.setPipeline(pipeline)
        pass.setBindGroup(0, group)
        pass.dispatchWorkgroups(1)
        pass.end()
        commands.copyBufferToBuffer(out, 0, copy, 0, out.size)
        device.queue.submit([commands.finish()])
        await copy.mapAsync(GPUMapMode.READ)
        const values = new Float32Array(copy.getMappedRange())
        const hits = Array.from({ length: 13 }, (_, i) => Array.from(values.subarray(i * 4, i * 4 + 3), Math.round))
        copy.unmap()
        return hits
      }
      const hits = [await draw(0, 0), await draw(u.chartBend, 0), await draw(u.chartBend, u.streetRise)]
      for (const r of [uniforms, out, copy, web]) r.destroy()
      return hits
    }, { data, live, u })
    const movers = [[9, 0, 0], [255, 0, 0], [9, 0, 0], [2, 255, 255], [5, 0, 255]]
    const ordinary = [[13, 0, 0], [2, 255, 255], [11, 0, 0], [14, 0, 0], [255, 0, 0], [14, 0, 0], ...movers, [14, 0, 0], [14, 0, 0]]
    assert.deepEqual(hits[0], ordinary, 'the physical map ignores the view displacement')
    assert.deepEqual(hits[1], ordinary)
    assert.deepEqual(hits[2], [[6, 0, 255], [3, 0, 255], [11, 0, 0], [6, 0, 255], [255, 0, 0], [6, 0, 255], ...movers, [6, 0, 255], [6, 0, 255]])
  })
