import { SurfacePass } from '../src/raysynapse/raster.ts'
import { inspectDepth } from '../scripts/raysynapse-depth.mjs'
import { Motion, bodyLimit, restless } from '../src/sandbox/light/motion.ts'

/** Exercise the actual camera draw and read both output attachments. No
 * hand-coded motion map, depth unpacker or browser screenshot is involved. */
export async function camera() {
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
    screen: projection, observer: Matrix.Identity(), siteBefore: previous(4, -.5), shipBefore: previous(-2, 1),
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
  const lens = { foliage: false, feedback: .88, phase: 0, preExposure: 1 }
  async function frame(jx, jy, w = width, h = height, depthCheck = false, nativeNear = near, [tw, th] = [w, h]) {
    const target = (format) => texture(format, GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC, tw, th)
    const colour = target('rgba16float'), motion = target('rgba16float'), buffer = target('depth32float')
    const passBuilder = device.createCommandEncoder()
    const pass = passBuilder.beginRenderPass({
      colorAttachments: [colour, motion].map(t => ({ view: t.createView(), loadOp: 'clear', storeOp: 'store' })),
      depthStencilAttachment: { view: buffer.createView(), depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' },
    })
    f.jitter = [jx, jy]
    f.lens = [1, 1, -2*jx/width, -2*jy/height]
    surfaces.draw(pass, program, f, { width: w, height: h, ...lens, near: nativeNear })
    pass.end()
    let d32
    if (depthCheck) {
      d32 = device.createBuffer({ size: th * 256, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ })
      owned.push(d32)
      passBuilder.copyTextureToBuffer({ texture: buffer, aspect: 'depth-only' }, { buffer: d32, bytesPerRow: 256 }, [tw, th])
    }
    device.queue.submit([passBuilder.finish()])
    const out = { velocity: [...await read(motion)], hdr: [...await read(colour)] }
    if (d32) {
      await d32.mapAsync(GPUMapMode.READ)
      const rows = new Float32Array(d32.getMappedRange())
      out.depth = rows[64 + 8]
      out.depths = [...rows].filter((_, i) => i % 64 < tw)
      d32.unmap()
    }
    return out
  }

  try {
    // All pixels at eight metres except the last column (open sky)
    // and two depths rounded to 1.0 with surviving surface records.
    const codes = [1, 9, 17, 8 * (bodyLimit + 1) + 1, 8 * restless + 1, 3, 3, 5, 1, 0]
    meta.fill(x => [x === 6 ? 143 : 0, 0, 0, codes[x]])
    depth.fill((x, y) => [x === 9 || y === 0 && (x === 0 || x === 6 || x === 7) ? 1 : z(8)])
    emission.fill((x, y) => [0, 0, 0, y === 0 && x === 0 ? -512 : y === 0 && x === 6 ? -4096 : 0])
    lit.fill((x, y) => [.1, .2, .3, x === 8 ? .25 : 1])
    const first = await frame(.41, -.31), next = await frame(-.47, .45)
    first.record = await audit()
    // Two moving through the same instance batch, only one is being
    // followed. Only stationary vehicles may use the ground transform.
    f.stationary = true
    const parked = await frame(.17, -.13)
    f.stationary = false
    emission.fill((x, y) => [0, 0, 0, x === 4 ? (y === 3 ? 2 : y === 4 ? bodyLimit + 1 : 32) / 128 : 0])
    const tracked = await frame(-.11, .19)
    emission.fill((x, y) => [0, 0, 0, y === 0 && x === 0 ? -512 : y === 0 && x === 6 ? -4096 : 0])
    // Repeatedly change the output around a fixed input grid. Distinct
    // texels expose an accidental stretch or a half-pixel shift.
    f.debug = true
    lit.fill((x, y) => [x / 16, y / 16, .25, 1])
    const grids = []
    for (const size of [[15, 13], [10, 8], [16, 12], [10, 8]]) {
      grids.push({ size, ...await frame(.41, -.31, width, height, true, near, size) })
    }
    f.debug = false
    lit.fill((x, y) => [.1, .2, .3, x === 8 ? .25 : 1])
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
    const remapped = await frame(0, 0, width, height, true, .17)

    // A foreground leaf alternates with its neighbour at the same screen
    // pixel. Two rows also contain disocclusions, wet ground and a lamp.
    f.shipBefore = projection
    lens.foliage = true
    const foliage = {}
    async function leaf(name, back, w = width, h = height) {
      const other = [1,3,1,3,5,17,9,8 * restless + 1,0,1]
      const row = back ? [13, 46, 2.1, 97] : [10, 40, 1.85, 95]
      meta.fill((x, y) => {
        const solid = (y === 3 && x === 9) || (y === 2 && back && x === 7)
        const code = y === 3 && back ? other[x] : solid ? 1 : 3
        return [y === 3 && back && x === 3 ? 143 : 0, 0, 0, code]
      })
      depth.fill((x, y) => {
        const d = y === 2 && x < 4 ? row[x] : back ? 18 : 16
        return [y === 3 && back && x === 8 ? 1 : z(d)]
      })
      emission.fill((x, y) => [0, 0, 0, y === 3 && ((back && !x) || x === 9) ? .25 : y === 2 && back && x === 7 ? 1 : 0])
      lit.fill((x, y) => [y === 2 && back && x === 6 ? Infinity : .1, .2, .3,
        y === 2 && back && x === 4 ? .4 : y === 2 && back && x === 5 ? .98 : 1])
      lens.phase = (lens.phase + 1) % 1024
      foliage[name] = await frame(back ? -.45 : .4, back ? .25 : -.4, w, h, true)
    }
    // Straddle the native 1023 → 0 → 1 wrap in both directions of
    // the grass/soil exchange while the previous depths remain valid.
    lens.phase = 1022
    await leaf('blade', false)
    await leaf('soil', true)
    foliage.soil.record = await audit()
    await leaf('reverse', false)
    f.siteBefore = previous(.1)
    await leaf('pan', true)
    f.siteBefore = projection
    await leaf('brake', false)
    f.siteBefore = previous(0,0,.125)
    await leaf('dolly', true)
    f.siteBefore = projection
    await leaf('rest', false)
    lens.phase += 3
    await leaf('skip', true)
    lens.phase = 0
    lens.feedback = 0
    await leaf('restart', false)
    lens.feedback = .88
    lens.preExposure = 2
    await leaf('exposed', true)
    lens.preExposure = 1
    await leaf('returning', false)
    f.gale = 15
    await leaf('wind', true)
    f.gale = 0
    await leaf('calm', false)
    await leaf('odd', true, 9, 7)
    await leaf('back', false)
    f.reset = true
    await leaf('jump', true)
    f.reset = false
    await leaf('settling', false)
    await leaf('steady', true)
    lens.foliage = false
    await leaf('disabled', false)

    // A crown with both woody and leafy samples, in front of tagged
    // terrain. Include water, a road, an unrelated hillside, a slope
    // too far behind the tree, a moving receiver and a close blade.
    lens.foliage = true
    f.stationary = true
    f.gale = 32
    await leaf('pausedBlade', false)
    await leaf('pausedSoil', true)
    await leaf('pausedReturn', false)
    async function canopy(name, tree) {
      const marks = [.125,.125,0,.125,.125,.125,.125,.125,.125,.25]
      const codes = [1,1,1,5,1,1,17,1,1,1]
      meta.fill(x => [0,0,0,tree && x !== 4 ? (x%2 ? 3 : 1) : codes[x]])
      depth.fill(x => [z(x === 9 ? (tree ? 16 : 18) : tree ? 512 : x === 5 ? 900 : 600)])
      emission.fill(x => [0,0,0,tree && x !== 4 ? (x === 9 ? 0 : .375) : marks[x]])
      lit.fill(x => [.15,.18,.21,!tree && x === 7 ? .95 : 1])
      lens.phase++
      foliage[name] = await frame(tree ? -.45 : .4, tree ? .25 : -.4, width, height, true)
    }
    await canopy('crown', true)
    await canopy('slope', false)
    for (let i = 2; i <= 13; i++) await canopy('bare' + i, false)
    await canopy('canopy', true)
    f.stationary = false
    await canopy('resume', false)
    f.stationary = true
    await canopy('frozen', true)
    f.siteBefore = previous(.1)
    await canopy('sweep', false)
    f.siteBefore = projection
    await canopy('stop', true)
    lens.feedback = 0
    await canopy('newShot', false)
    lens.feedback = .88
    // Backlit sprigs against open sky, another tree and opaque
    // scenery. Neither a translucent sample nor a moving subject is
    // allowed to seed foliage history.
    async function skyline(name, leaves) {
      meta.fill(x => [0,0,0,leaves ? [3,1,1,1,3,3,3,17,3,3][x] : [0,0,0,0,3,1,0,0,0,5][x]])
      depth.fill(x => [leaves ? z(512) : x === 4 || x === 5 ? z(2900) : x === 9 ? z(600) : 1])
      emission.fill(x => [0,0,0,leaves && x === 1 ? .375 : !leaves && x === 5 ? .125 : 0])
      lit.fill(x => [.1,.2,.3,leaves && x === 6 || !leaves && x === 8 ? .92 : 1])
      lens.phase++
      foliage[name] = await frame(leaves ? .3 : -.45,leaves ? -.25 : .4,width,height,true)
    }
    await skyline('sprigs', true)
    await skyline('openAir', false)
    await skyline('sprigsAgain', true)
    f.stationary = false
    await skyline('flying', false)
    lens.foliage = false
    f.stationary = false
    f.gale = 0

    // Two optical distances, the scene eye limited to 14.5 km for
    // both. A planet of physical radius 6371 km rises under that eye.
    meta.fill(() => [0, 0, 0, 0])
    lit.fill(() => [.1, .2, .3, 1])
    emission.fill(() => [0, 0, 0, 0])
    depth.fill(() => [1])
    f.screen = f.siteBefore = previous(0, 0, -14500)
    f.observer = Matrix.Translation(0, 0, 14500)
    f.axes = [[1,0,0],[0,1,0],[0,0,1]]
    f.planet = new Vector4(0,0,-6371000-350000,350000)
    const cold = await frame(0, 0)
    f.planet.set(0,0,-6371000-500000,500000)
    const orbit = await frame(0, 0)
    f.reset = true
    const reset = await frame(0, 0)
    f.reset = false
    f.planet = undefined
    f.siteBefore = Matrix.RotationZ(Math.PI / 2).multiply(projection)
    const stars = await frame(0, 0)
    return { first, next, parked, tracked, grids, cut, roll, clear, cloud, separated, still, ramp, bevel, remapped, ...foliage, cold, orbit, reset, stars }
  } finally {
    for (const image of owned) image.destroy()
    surfaces.dispose()
  }
}
