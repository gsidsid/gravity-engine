// GRAVITY_BROWSER=chrome node tests/raysynapse-motion.test.mjs --gpu
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { withGPU } from './gpu-fixture.mjs'
import { FlightShot, SkyHistory, SurfacePass, depthScale } from '../src/raysynapse/raster.ts'
import { readLens } from '../src/raysynapse/view.ts'
import { computeSource } from '../scripts/raysynapse-depth.mjs'
import { bodyStart, flightReceiver, flightSurface, planetStart } from '../src/raysynapse/surface.wgsl.ts'

test('the recorder uses the same receiver as the flight camera, without a second display pass', () => {
  assert.ok(flightSurface.startsWith(flightReceiver))
  assert.ok(computeSource().startsWith(flightReceiver))
  assert.ok(!computeSource().includes('@fragment'))
  assert.ok(!computeSource().includes('var<storage, read_write>'))
  assert.ok(!flightSurface.includes('texture_storage_2d'))
})

test('the flight triangle uses the current RaySynapse viewport on every scale change', () => {
  const matrix = { m: new Float32Array(16) }
  const fields = {
    observer: matrix, siteBefore: matrix, shipBefore: matrix,
    lit: { width: 1280, height: 720 }, lens: [1,1,0,0], jitter: [0,0],
    near: .12, far: 30000, bodies: 0,
  }
  const surfaces = Object.assign(Object.create(SurfacePass.prototype), {
    engine: { _device: { queue: { writeBuffer() {} } } }, data: new Float32Array(bodyStart),
    sky: { write() {} }, bindings() {},
  })
  const events = []
  const pass = {
    setPipeline() {}, setBindGroup() {},
    setViewport(...values) { events.push(values) },
    draw(n) { events.push(n) },
  }
  for (const [width, height] of [[853,480], [1280,720], [855,483]]) {
    surfaces.draw(pass, {}, fields, { width, height, preExposure: 1 })
    assert.deepEqual(events.splice(0), [[0,0,width,height,0,1], 3])
  }
})

test('a flight shot tolerates orbital travel, resets on a cut, and restores the exact cockpit clip', () => {
  const pose = (range, turn = 0, roll = 0) => [
    1,0,0,0, Math.sin(roll),Math.cos(roll),0,0,
    Math.sin(turn),0,Math.cos(turn),0, 0,0,range,1,
  ]
  const shot = new FlightShot()
  assert(shot.advance(pose(60), .8, .12, false))
  let changes = 0
  for (let i = 1; i <= 240; ++i) {
    const near = .12 * 500 ** (i / 240), saved = shot.near
    assert(!shot.advance(pose(500 * near), .8, near, false))
    assert(shot.near <= near && shot.near * 1.6 >= near)
    if (shot.near !== saved) changes++
  }
  assert(changes > 0 && changes < 24)
  assert(shot.advance(pose(4), .8, .035, false)) // the eye jumped
  assert(shot.advance(pose(4, .55), .8, .035, false))
  assert(shot.advance(pose(4, .55, .55), .8, .035, false))
  assert(shot.advance(pose(4, .55, .55), .45, .035, false))
  assert(shot.advance(pose(4, .55, .55), .45, .035, true))
  for (let i = 0; i <= 3; ++i) assert(!shot.advance(pose(4, .55, .55), .45, .28, false))
  assert.equal(shot.near, .28)
})

test('native D32 matches independently projected cockpit, hull, horizon and far plane samples', () => {
  for (const near of [.035, .12, .28, 60]) for (const far of [52000, 1e9]) {
    const native = near / 1.6
    assert.equal(depthScale(near, far, near), 1)
    const scale = Math.fround(depthScale(near, far, native))
    const projection = (d, n) => Math.fround((1 - n/d)/(1 - n/far))
    for (const z of [near, near*1.001, near*1.5, 1500, 10000, far*.999999, far]) {
      const source = projection(z, near)
      const mapped = Math.fround(1 - Math.fround(Math.fround(1-source) * scale))
      assert(Math.abs(mapped - projection(z, native)) <= 2 ** -23)
      if (z === far) assert.equal(mapped, 1)
    }
  }
})

test('planetary motion tracks a fixed point through polar rotation and a missing chart', () => {
  const axes = (longitude, latitude) => {
    const [s, c] = [Math.sin(longitude), Math.cos(longitude)]
    const [z, r] = [Math.sin(latitude), Math.cos(latitude)]
    return [[-s,c,0],[r*c,r*s,z],[z*c,z*s,-r]]
  }
  const screen = { m: [1.6,0,0,0, 0,2,0,0, .2,.1,-1,-1, 14000,18000,3000,2] }
  const matrix = new Float32Array(bodyStart)
  const lens = new SkyHistory()
  const record = picture => {
    lens.write(matrix, {screen, reset: false, ...picture})
    return matrix.slice(planetStart, bodyStart)
  }
  const last = { axes: axes(.3,Math.PI/2), planet: {x:120000, y:-6700000, z:-290000, w:365000} }
  const next = { axes: axes(-1.1,Math.PI/2-.01), planet: {x:-320000, y:-7500000, z:-190000, w:1130000} }
  const fixed = [600000, 51000, 6370000]
  const ray = ({axes, planet}) => axes.map(([x,y,z], i) =>
    x*fixed[0] + y*fixed[1] + z*fixed[2] + [planet.x,planet.y,planet.z][i])
  const project = (m, v, w) => [0,1,2,3].map(r => m[r]*v[0]+m[r+4]*v[1]+m[r+8]*v[2]+w*m[r+12])
  const zero = new Float32Array(16)
  assert.deepEqual(record(last), zero)
  const actual = project(record(next), ray(next), 1)
  const expected = project(screen.m, ray(last), 0)
  for (let i = 0; i < 4; i++) assert(Math.abs(actual[i] - expected[i]) < .5)
  assert.deepEqual(record({ ...next, reset: true }), zero)
  assert.deepEqual(record({}), zero)
  assert.deepEqual(record(next), zero)
  // The two offsets must be subtracted before conversion to float32.
  record({ ...next, planet: { ...next.planet, x: 2e8 } })
  const moved = record({ ...next, planet: { ...next.planet, x: 2e8 + .25 } })
  assert(Math.abs(moved[12] + .4) < 1e-6)
})

test('a stationary view retains consecutive foliage through native phase wrap and rejects cuts at the same phase', () => {
  const floats = new Float32Array(256), bytes = new Uint8Array(floats.buffer)
  floats[88] = 10
  floats[89] = 8
  floats[108] = .01
  floats[116] = floats[119] = 1
  const lens = { foliage: true }
  const screen = { m: new Float32Array(16) }
  const fields = { screen, siteBefore: screen, lit: { width: 10, height: 8 }, jitter: [.1,0], gale: 0, gain: 1 }
  // Exercise the actual field uniform selection with a resident buffer.
  const limits = { maxStorageBufferBindingSize: 1024, maxBufferSize: 1024 }
  const pass = Object.assign(Object.create(SurfacePass.prototype), {
    engine: { _device: { limits } }, blades: { size: 320 },
  })
  function sample(phase, feedback = .88) {
    floats[100] = feedback
    floats[101] = phase
    readLens(lens, bytes, 0, bytes.byteLength)
    return pass.foliage(fields, lens)
  }
  assert.equal(sample(1022), 1)
  for (let i = 1023; i <= 2048; i++) assert.equal(sample(i % 1024), 2, String(i))
  // A reset by the native camera also reports phase 1 after a 0.
  assert.equal(sample(1, 0), 1)
  assert.equal(sample(2), 2)
  assert.equal(sample(1023), 1)
  assert.equal(sample(1), 1) // skipped phase 0
  fields.reset = true
  assert.equal(sample(1023), 0)
  fields.reset = false
  assert.equal(sample(0), 1)
  assert.equal(sample(1), 2)
})

if (process.argv.includes('--gpu')) test('native motion carries each receiver across jitter, roll, occlusion, weather and odd view sizes', async () => {
  // The same additional visibility as renderer-fixture.mjs --cover.
  const { grids, ...frames } = await withGPU(async () => {
    const { camera } = await import('/tests/raysynapse-motion-browser.mjs')
    return camera()
  }, undefined, { plugins: [{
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
  // RaySynapse owns full-size attachments even at a reduced scene
  // resolution. Colour, motion and D32 must stop at the same boundary.
  const native = grids[1], clear = [0, 0, 0, 0]
  for (const grid of grids) {
    const [width, height] = grid.size
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const active = x < 10 && y < 8, i = y * width + x
      assert.deepEqual(grid.hdr.slice(4*i, 4*i+4), active ? [x/16, (7-y)/16, .25, 1] : clear)
      assert.deepEqual(grid.velocity.slice(4*i, 4*i+4), active ? tap(native, x, y) : clear)
      assert.equal(grid.depths[i], active ? native.depths[y*10+x] : 1)
    }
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
    assert.equal(prior, frame === frames.first ? 0 : sky)
    assert(sky > 64000)
    close(tap(frame, 0, 7)[3], 8192, 8)
    close(tap(frame, 7, 7)[3], 32000 + 2500*Math.log2(50000/32000), 32)
    assert.equal(tap(frame, 6, 7)[3], tap(frame, 7, 7)[3])
  }
  assert.deepEqual(tap(frames.parked, 4), tap(frames.parked, 0))
  assert.deepEqual(tap(frames.tracked, 4), tap(frames.tracked, 2))
  assert.deepEqual(tap(frames.tracked, 4, 3), tap(frames.tracked, 3, 3))
  assert.equal(tap(frames.tracked, 4, 2)[2], 0)
  const recorded = frames.first.record
  assert.deepEqual(recorded.shown, recorded.prior)
  close(recorded.shown[3], 8192, 8)
  close(recorded.shown[7], -8, .01)
  assert.equal(recorded.shown[39], 0)
  close(recorded.shown[27], 50000, 32)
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
  close(frames.remapped.depth, (1 - .17/8) / (1 - .17/50000), .000001)
  assert.deepEqual(frames.remapped.velocity, frames.bevel.velocity)
  // At rest, the previous key follows the blade or its immediate soil
  // neighbour. The motion target's current key, recorder and D32 still
  // describe the visible surface. Reading the recorder did not change it.
  for (const x of [0,1]) {
    assert.deepEqual(tap(frames.soil, x), [0,0,16,18])
    assert.deepEqual(tap(frames.reverse, x), [0,0,18,16])
  }
  close(frames.soil.depth, (1 - .25/18) / (1 - .25/50000), .000001)
  close(frames.soil.record.shown[4 * 30 + 3], 18, .01)
  // Architecture, a wet receiver, water, moving body, ship and soil on
  // soil. The restless object rejects motion, sky remains sky.
  for (const x of [2,3,4,5,6,9]) close(tap(frames.soil, x)[2],18,.01)
  assert.equal(tap(frames.soil, 7)[2],0)
  assert(tap(frames.soil, 8)[3] > 64000)
  for (let x = 2; x < 10; ++x) close(tap(frames.reverse, x)[2],16,.01)
  // Relative and absolute separation, near and far caps, opacity,
  // invalid colour and a reflection probe. No stale leaf on return.
  for (const [x, d] of [13,46,2.1,97,0,18,0,18].entries()) close(tap(frames.soil,x,5)[2],d,.001 * d + .001)
  for (const [x, d] of [10,40,1.85,95,16,16,16,16].entries()) close(tap(frames.reverse,x,5)[2],d,.001 * d + .001)
  close(tap(frames.pan,0)[0], .1/36, .00001)
  close(tap(frames.dolly,0)[2], 17.875, .018)
  for (const name of ['pan','wind','skip','exposed']) close(tap(frames[name],0)[2],18,.01)
  for (const name of ['blade','brake','rest','restart','returning','calm','back','settling','disabled'])
    close(tap(frames[name],0)[2],16,.01)
  assert.equal(tap(frames.jump,0)[2],0)
  assert.deepEqual(tap(frames.steady,0),[0,0,16,18])
  // A paused gale freezes displacement even at grazing incidence.
  // Sign marks the previous depth and never changes D32.
  close(tap(frames.pausedSoil,0)[2],-16,.01)
  close(tap(frames.pausedSoil,0,5)[2],-10,.01)
  close(tap(frames.pausedSoil,1,5)[2],-40,.04)
  close(tap(frames.pausedReturn,1,5)[2],-46,.05)
  close(tap(frames.pausedSoil,2,5)[2],2.1,.01)
  close(tap(frames.pausedSoil,3,5)[2],97,.1)
  for (const x of [2,3,4,5,6,7,8,9]) assert(tap(frames.pausedSoil,x)[2] >= 0)
  close(frames.pausedSoil.depth, (1 - .25/18) / (1 - .25/50000), .000001)
  for (const x of [0,1,8]) {
    const tree = tap(frames.crown,x)[3], slope = tap(frames.slope,x)[3]
    close(tree, 512, .52)
    close(slope, 600, .6)
    assert.equal(tap(frames.slope,x)[2], -tree)
    assert.equal(tap(frames.bare12,x)[2], -slope)
    assert.equal(tap(frames.bare13,x)[2], slope)
    assert.equal(tap(frames.canopy,x)[2], -slope)
  }
  close(frames.slope.depth, (1 - .25/600) / (1 - .25/50000), .000001)
  for (const x of [2,3,4,5,6,7]) assert(tap(frames.slope,x)[2] >= 0, 'invalid crown support ' + x)
  close(tap(frames.slope,9)[2],-16,.01)
  close(tap(frames.resume,9)[2],18,.01)
  for (const name of ['crown','resume','frozen','sweep','stop','newShot'])
    assert(tap(frames[name],0)[2] >= 0, name)
  for (const x of [0,1,4]) {
    const first = tap(frames.sprigs,x)[3], gap = tap(frames.openAir,x)[3]
    assert(gap > (x === 4 ? 2800 : 64000))
    assert.equal(tap(frames.openAir,x)[2], -first)
    assert.equal(tap(frames.sprigsAgain,x)[2], -gap)
    assert(tap(frames.flying,x)[2] >= 0)
  }
  for (const x of [2,3,5,6,7,8,9])
    assert(tap(frames.openAir,x)[2] >= 0, 'invalid skyline support ' + x)
  const h = 500000, radius = 6371000
  const a = 1 + .1 ** 2 + .125 ** 2, b = radius + h, c = h * (2*radius + h)
  const depth = c / (b + Math.sqrt(b*b - a*c))
  const [sx, sy, before, now] = tap(frames.orbit, 5, 3)
  const zoom = depth / (depth - 150000) - 1
  close(sx, .05 * zoom, .00005)
  close(sy, -.0625 * zoom, .00005)
  close(before, 32000 + 2500 * Math.log2((depth-150000) / 32000), 32)
  close(now, 32000 + 2500 * Math.log2(depth / 32000), 32)
  assert.equal(tap(frames.cold, 5, 3)[2], 0)
  assert.equal(tap(frames.reset, 5, 3)[2], 0)
  // The site turned through a right angle, but the stars stayed still.
  close(tap(frames.stars, 5, 3)[0], 0, .00001)
  close(tap(frames.stars, 5, 3)[1], 0, .00001)
  assert(tap(frames.stars, 5, 3)[2] > 64000)
  assert.equal(frames.still.velocity.length, 9 * 7 * 4)
  for (let j = 0; j < frames.still.velocity.length; j += 4) {
    close(frames.still.velocity[j], 0, .00001)
    close(frames.still.velocity[j+1], 0, .00001)
  }
})
