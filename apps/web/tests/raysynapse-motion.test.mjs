// GRAVITY_BROWSER=chrome node tests/raysynapse-motion.test.mjs --gpu
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { withGPU } from './gpu-fixture.mjs'
import { computeSource } from '../scripts/raysynapse-depth.mjs'
import { flightReceiver, flightSurface } from '../src/raysynapse/surface.wgsl.ts'

test('the recorder uses the same receiver as the flight camera, without a second display pass', () => {
  assert.ok(flightSurface.startsWith(flightReceiver))
  assert.ok(computeSource().startsWith(flightReceiver))
  assert.ok(!computeSource().includes('@fragment'))
  assert.ok(!flightSurface.includes('texture_storage_2d'))
})

/** Exercise the actual camera draw and read both output attachments. No
 * hand-coded motion map, depth unpacker or browser screenshot is involved. */
async function camera() {
  const { SurfacePass } = await import('/src/raysynapse/raster.ts')
  const { inspectDepth } = await import('/scripts/raysynapse-depth.mjs')
  const { Motion, bodyLimit, restless } = await import('/src/sandbox/light/motion.ts')
  const { engine, device, read, Matrix, Vector4 } = window.fixture
  const surfaces = new SurfacePass(engine)
  const program = await surfaces.prepared
  const width = 10, height = 8, near = .25, far = 50000
  const projection = Matrix.PerspectiveFovRH(Math.PI / 2, 1, near, far, true)
  const previous = (x = 0, y = 0, z = 0) => Matrix.Translation(x, y, z).multiply(projection)
  const moving = new Motion()
  for (let i = 0; i < bodyLimit; i++) moving.claim()
  moving.move(2, Matrix.Translation(0, 1, 0))
  moving.move(bodyLimit + 1, Matrix.Translation(0, -3, 0))
  moving.advance(projection)
  moving.move(2, Matrix.Translation(0, -1, 0))
  moving.move(bodyLimit + 1, Matrix.Identity())

  const owned = []
  function texture(format, usage, w = width, h = height) {
    const result = device.createTexture({ format, size: [w, h], usage })
    owned.push(result)
    return result
  }
  const input = (format) => {
    const image = texture(format, GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST)
    const core = { _hardwareTexture: { view: image.createView() } }
    return {
      core, getInternalTexture: () => core,
      fill(pixel) {
        const data = []
        for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.push(...pixel(x, y))
        const values = format === 'rgba8unorm' ? new Uint8Array(data)
          : format === 'rgba16float' ? new Float16Array(data) : new Float32Array(data)
        device.queue.writeTexture({texture: image}, values, {bytesPerRow: values.byteLength / height}, [width, height])
      },
    }
  }
  const lit = input('rgba16float'), meta = input('rgba8unorm'), depth = input('r32float')
  const emission = input('rgba16float'), light = input('rgba16float'), away = input('rgba16float')
  const f = {
    lit: {width, height, texture: lit.core}, meta: meta.core, depth: depth.core, emission: emission.core,
    observer: Matrix.Identity(), siteBefore: previous(4, -.5), shipBefore: previous(-2, 1),
    near, far, cabin: 0, gale: 25, reset: false, gain: 1, debug: false,
    transforms: moving.advance(projection), bodies: moving.used,
  }
  const observe = inspectDepth(surfaces)
  const plane = () => {
    const image = texture('rgba16float', GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.COPY_SRC)
    return { image, texture: { _hardwareTexture: { view: image.createView() } } }
  }
  const t = { w: width, h: height, signed: plane(), audit: plane() }
  async function audit() {
    observe(t, f)
    void t.image
    return { shown: [...await read(t.signed.image)], prior: [...await read(t.audit.image)] }
  }
  const z = (d) => (1 - near / d) / (1 - near / far)
  async function frame(jx, jy, w = width, h = height, depthCheck = false) {
    const target = (format) => texture(format, GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC, w, h)
    const colour = target('rgba16float'), motion = target('rgba16float'), buffer = target('depth32float')
    const passBuilder = device.createCommandEncoder()
    const pass = passBuilder.beginRenderPass({
      colorAttachments: [colour, motion].map(t => ({ view: t.createView(), loadOp: 'clear', storeOp: 'store' })),
      depthStencilAttachment: { view: buffer.createView(), depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' },
    })
    f.jitter = [jx, jy]
    f.lens = [1, 1, -2*jx/width, -2*jy/height]
    surfaces.draw(pass, program, f, { width: w, height: h, preExposure: 1 })
    pass.end()
    let d32
    if (depthCheck) {
      d32 = device.createBuffer({ size: h * 256, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ })
      owned.push(d32)
      passBuilder.copyTextureToBuffer({ texture: buffer, aspect: 'depth-only' }, { buffer: d32, bytesPerRow: 256 }, [w,h])
    }
    device.queue.submit([passBuilder.finish()])
    const out = { velocity: [...await read(motion)], hdr: [...await read(colour)] }
    if (d32) {
      await d32.mapAsync(GPUMapMode.READ)
      out.depth = new Float32Array(d32.getMappedRange())[64 + 8]
      d32.unmap()
    }
    return out
  }

  try {
    // All pixels at eight metres except the last column (open sky)
    // and two depths rounded to 1.0 with surviving surface records.
    const codes = [1, 9, 17, 8 * (bodyLimit + 1) + 1, 8 * restless + 1, 3, 3, 5, 1, 0]
    meta.fill(x => [x === 6 ? 143 : 0, 0, 0, codes[x]])
    depth.fill((x, y) => [x === 9 || y === 0 && (x === 0 || x === 7) ? 1 : z(8)])
    emission.fill((x, y) => [0, 0, 0, y === 0 && x === 0 ? -512 : 0])
    lit.fill((x, y) => [.1, .2, .3, x === 8 ? .25 : 1])
    const first = await frame(.41, -.31), next = await frame(-.47, .45)
    first.record = await audit()
    f.reset = true
    const cut = await frame(.3, .1)
    f.reset = false
    f.shipBefore = previous(0, 0, 10)
    f.siteBefore = Matrix.RotationZ(Math.PI/2).multiply(projection)
    const roll = await frame(.1, -.2)

    // The geomesh can lie below sea level. A ray then crosses the
    // reference sphere before it reaches dry ground under a clear sky.
    f.siteBefore = previous(4)
    f.clouds = { light, away, toScreen: projection }
    f.planet = new Vector4(0, 0, -6371005, 5)
    meta.fill(() => [0, 0, 0, 1])
    depth.fill(() => [z(3000)])
    emission.fill(() => [0, 0, 0, 0])
    lit.fill(() => [.1, .2, .3, 1])
    light.fill(() => [0, 0, 0, 1])
    away.fill(() => [0, 0, 0, 0])
    const clear = await frame(0, 0)
    f.planet = undefined
    light.fill(() => [0, 0, 0, .25])
    away.fill(() => [.75, 0, .75, 0])
    const cloud = await frame(0, 0)
    cloud.record = await audit()
    f.siteBefore = previous(500)
    const separated = await frame(0, 0)

    f.clouds = undefined
    f.siteBefore = projection
    f.gale = 0
    const still = await frame(-.45, .15, 9, 7)
    depth.fill(() => [z(8)])
    // Twelve isolated reflections of increasing strength, interleaved
    // with dark material. A threshold must not reverse their order.
    const power = [.05,.07,.09,.1,.125,.17,.225,.25,.279,.281,.4,2]
    lit.fill((x, y) => [x < 8 && x % 2 && y < 6 && y % 2 ? power[4*(y >> 1)+(x >> 1)] : .02, 0, 0, 1])
    const ramp = await frame(0, 0)
    meta.fill((x, y) => [0, 0, 0, x === 1 && y === 6 ? 0 : 1])
    emission.fill((x, y) => [x === 8 && y === 1 ? .6 : 0, 0, 0, 0])
    lit.fill((x, y) => {
      const sun = x === 1 && y === 6 || x === 8 && y === 1
      const straight = x === 1 && y <= 2, diagonal = x === 3+y && y <= 2
      return [x === 8 && y === 6 ? Infinity : sun || straight || diagonal ? 2 : .02, 0, 0, 1]
    })
    const bevel = await frame(0, 0, width, height, true)
    return { first, next, cut, roll, clear, cloud, separated, still, ramp, bevel }
  } finally {
    for (const image of owned) image.destroy()
    surfaces.dispose()
  }
}

if (process.argv.includes('--gpu')) test('native motion carries each receiver across jitter, roll, occlusion, weather and odd view sizes', async () => {
  // The same additional visibility as renderer-fixture.mjs --cover.
  const frames = await withGPU(camera, undefined, { plugins: [{
    name: 'flight-test:inspect-depth', enforce: 'pre',
    transform(code, id) {
      if (id.endsWith('/src/raysynapse/raster.ts'))
        return code.replace('visibility = GPUShaderStage.FRAGMENT', 'visibility = GPUShaderStage.FRAGMENT | GPUShaderStage.COMPUTE')
    },
  }] })
  const tap = (frame, x, y = 4) => frame.velocity.slice(4*(10*y+x), 4*(10*y+x+1))
  const close = (actual, want, delta) => assert(Math.abs(actual - want) < delta, actual + ' vs ' + want)
  for (const frame of Object.values(frames)) {
    assert(frame.hdr.every(Number.isFinite))
    assert(frame.velocity.every(Number.isFinite))
  }
  for (const frame of [frames.first, frames.next]) {
    for (const [x, tx, ty] of [[0,4,-.5], [1,-2,1], [2,0,2], [3,0,-3], [6,4,-.5], [7,4,-.5]]) {
      const [u,v,prior,now] = tap(frame, x)
      close(u, tx / 16, .0003)
      close(v, -ty / 16, .0003)
      close(prior, 8, .01)
      close(now, 8, .01)
    }
    // Independently animated, windblown leaves and blowing snow.
    for (const x of [4, 5, 8]) assert.equal(tap(frame, x)[2], 0)
    const [u,v,prior,sky] = tap(frame, 9)
    close(u, 0, .00001)
    close(v, 0, .00001)
    assert.equal(prior, sky)
    assert(sky > 64000)
    close(tap(frame, 0, 7)[3], 8192, 8)
    assert(tap(frame, 7, 7)[3] < 62000)
  }
  const recorded = frames.first.record
  assert.deepEqual(recorded.shown, recorded.prior)
  close(recorded.shown[3], 8192, 8)
  close(recorded.shown[7], -8, .01)
  assert.equal(recorded.shown[39], 0)
  close(frames.cloud.record.prior[3], 3000, 4)
  assert.equal(frames.cloud.record.shown[3], 0)
  for (let x = 0; x < 10; x++) assert.equal(tap(frames.cut, x)[2], 0)
  assert.equal(tap(frames.roll, 1)[2], 0) // previously behind the eye
  const [u, v] = tap(frames.roll, 7, 3)
  const x = (7.5 - .1)/10 - .5, y = (4.5 + .2)/8 - .5
  close(u, -y - x, .0003)
  close(v, y - x, .0003)
  close(tap(frames.clear, 4)[2], 3000, 4)
  const cloudZ = 1000 / Math.hypot(.1, .125, 1)
  close(tap(frames.cloud, 4)[2], cloudZ, 1)
  assert.equal(tap(frames.separated, 4)[2], 0)
  const output = (frame, x, y) => frame.hdr[4 * ((7-y) * 10 + x)]
  const ramp = Array.from({ length: 12 }, (_, j) => output(frames.ramp, 2*(j%4)+1, 2*(j>>2)+1))
  assert.deepEqual(ramp, [...ramp].sort((a,b) => a-b))
  assert(ramp.at(-1) < .01 && ramp.at(-1) > ramp[0])
  // A continuous vertical or diagonal reflection, one-pixel star and
  // authored lamp each survive. An invalid colour cannot reveal a lamp.
  for (const [x, y] of [[1,1], [4,1], [1,6], [8,1]])
    close(output(frames.bevel, x, y), 2 ** 2.2, .01)
  close(frames.bevel.depth, (1 - .25/8) / (1 - .25/50000), .000001)
  assert.equal(frames.still.velocity.length, 9 * 7 * 4)
  for (let j = 0; j < frames.still.velocity.length; j += 4) {
    close(frames.still.velocity[j], 0, .00001)
    close(frames.still.velocity[j+1], 0, .00001)
  }
})
