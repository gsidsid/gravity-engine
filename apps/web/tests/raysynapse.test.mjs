import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { unpack } from 'raysynapse/dist/shaders.js'
import { flightSource } from '../scripts/raysynapse.ts'
import { flightShader } from '../src/raysynapse/display.ts'
import { ResolvePrograms } from '../src/raysynapse/resolve.ts'
import { shutterShader } from '../src/raysynapse/shutter.ts'
import { AdaptiveScale, daylightExposure, daylightMinimum, LightingHistory, readLens, Recovery, selectScale } from '../src/raysynapse/view.ts'
import { frameBudget } from '../src/sandbox/optics/budget.ts'
import { lensMesh } from '../src/raysynapse/navigation.ts'
import { withGPU } from './gpu-fixture.mjs'
import { compareResolve } from './raysynapse-resolve-browser.mjs'

const require = createRequire(import.meta.url)
const sdk = name => readFileSync(require.resolve('raysynapse/dist/' + name), 'utf8')
const physical = 'physical-temporal-linear-resolve-ps.wgsl'

test('the pinned port recognises the Wasm bridge and the output pack and refuses drift', () => {
  for (const file of ['native.js', 'renderer.js', 'raysynapse.js']) {
    const original = sdk(file)
    const source = flightSource(file, original)
    assert.notEqual(source, original)
    if (file === 'renderer.js')
      assert.ok(source.includes("index('TemporalHistory', this.gravity ? 'output' : preset.history)"))
    assert.throws(() => flightSource(file, original + ' '), /Review the RaySynapse port/)
    assert.throws(() => flightSource(file, source), /Review the RaySynapse port/)
  }
  const base = JSON.parse(sdk('shaders/base.json'))
  let changed = []
  for (const [key, source] of unpack(base, base)) {
    const result = flightShader(key, source)
    if (source !== result) {
      changed.push(key)
      if (key === physical) {
        // Generated identifiers are part of this adapter's contract.
        assert.equal(createHash('sha256').update(source).digest('hex'),
          '488e97d8250885e9dcf892376ae55ae69c631a0fa12347970e34bdcb78561512')
        assert.ok(result.includes('if (stillCoverage) { aC = mix(aC, bU, .95); }'))
        assert.ok(result.includes('if (stillCoverage) { iD *= .05; }'))
        assert.ok(result.includes('nW(a,H,aB,ac,j.w)'))
        assert.ok(!result.includes('og(ez,a)'))
        assert.throws(() => flightShader(key, source.replace('rf(n)', 'rf(k)')), /Review the RaySynapse/)
        assert.throws(() => flightShader(key, result), /Review the RaySynapse/)
        assert.throws(() => flightShader(key, source.replace('t.lY=bk;', '')), /Review the RaySynapse/)
        assert.throws(() => flightShader(key, source + source), /Review the RaySynapse/)
      } else assert.match(result, /flightDisplay\(F,a,bo.jv.yz,bo.b.x\)/)
    }
  }
  assert.deepEqual(changed.sort(), ['output-ps.wgsl', physical])
  assert.throws(() => flightShader('output-ps.wgsl', 'changed'), /Review the RaySynapse/)
})

test('orbital sun drift keeps history, lighting jumps and inspection changes start a new take', () => {
  const history = new LightingHistory()
  const frame = (angle, gain, view = 0) => history.changed({
    sunward: { x: Math.sin(angle), y: Math.cos(angle), z: 0 },
    sun: { r: gain, g: gain * .97, b: gain * .7 },
  }, view)
  assert.equal(frame(0, 1), true)
  for (let i = 1; i <= 128; i++) assert.equal(frame(.01*i, 1 + i/32), false)
  assert.equal(frame(1.5, 5), true)
  assert.equal(frame(1.5, .001), true)
  assert.equal(frame(1.5, .005), false)
  assert.equal(frame(1.5, .005, 3), true)
  assert.equal(frame(1.5, .005, 3), false)
  assert.equal(frame(1.5, .005, 2), true)
  assert.equal(frame(1.5, .005), true)
})

test('the daylight meter leaves bright skies alone and eases shadow gain through sunset', () => {
  const { compensation, maximum } = daylightExposure
  const gain = (day, luminance) => {
    const ev = Math.min(maximum, Math.max(daylightMinimum(day), Math.log2(8 * luminance)))
    return 2 ** (compensation - ev) / 1.2
  }
  assert.ok(Math.abs(gain(1, .6) - 1) < 1e-6)
  assert.ok(Math.abs(gain(0, .01) - 1) < 1e-6)
  assert.ok(Math.abs(gain(.5, .01) - Math.sqrt(2.1)) < 1e-6)
  assert.ok(Math.abs(gain(1, .01) - 2.1) < 1e-6)
  assert.ok(gain(1, .07) > 1.25 && gain(1, .07) < 1.4)
})

test('native camera uploads are borrowed, upper-left, subpixel and exact-size', () => {
  const bytes = new Uint8Array(1200)
  const f = new Float32Array(bytes.buffer, 80, 256)
  f[88] = 1280
  f[89] = 720
  f[100] = .88
  f[101] = 6
  f[108] = -.25 / f[88]
  f[109] = .5 / f[89]
  f[116] = 2
  f[119] = .25
  const lens = {}
  readLens(lens, bytes.subarray(24), 56, 1024)
  assert.deepEqual(lens, { width: 1280, height: 720, phase: 6, feedback: f[100], jx: f[108], jy: -f[109], preExposure: .5 })
  for (const [flags, defocus, radius, expected] of [
    [0, 0, 1.1, 1], [1, 0, 1.5, 1], [4, 0, 1.1, 2], [8, 0, 1.1, 2],
    [4, .01, 1.1, 0], [0, 0, 2, 0], [8, 0, 32, 0],
  ]) {
    f[135] = flags
    f[141] = defocus
    f[143] = radius
    assert.equal(readLens(lens, bytes.subarray(24), 56, 1024), expected)
  }
  for (const [index, invalid] of [[100,-.1],[100,1],[101,.5],[101,-1],[101,1024],
    [116,0],[116,NaN],[116,Infinity],[119,0],[119,Infinity],[119,NaN],[119,2 ** 127]]) {
    const saved = f[index]
    f[index] = invalid
    assert.throws(() => readLens(lens, bytes, 80, 1024), /Invalid/)
    assert.equal(lens.preExposure, .5)
    f[index] = saved
  }
  f[108] = NaN
  assert.ok(Number.isFinite(lens.jx))
  assert.throws(() => readLens(lens, bytes, 80, 1024), /Invalid/)
  assert.throws(() => readLens(lens, bytes, 80, 512), /layout/)
})

test('resolve variants stay local to the pipeline and can finish out of order without blocking a draw', async () => {
  const cache = new ResolvePrograms(), pending = []
  const device = {
    createRenderPipelineAsync(desc) {
      const job = Promise.withResolvers()
      pending.push({ desc, ...job })
      return job.promise
    },
  }
  const module = {}, layout = {}
  const desc = { layout, fragment: { module, entryPoint: 'psResolve', targets: [{}, {}], constants: { other: 7 } } }
  const kept = { ...desc, fragment: { ...desc.fragment, targets: [null, {}] } }
  cache.module(module, 'override flightGrid: u32 = 0u;')
  cache.grid = 2
  for (const ignore of [{ ...desc, layout: 'auto' }, { ...desc, fragment: { ...desc.fragment, module: {} } },
    { ...desc, fragment: { ...desc.fragment, entryPoint: 'other' } }]) {
    const p = cache.track(ignore, {})
    assert.strictEqual(cache.select(device, p), p)
  }
  assert.equal(pending.length, 0)
  const pair = cache.track(desc, {}), one = cache.track(kept, {})
  for (const [grid, p] of [[2, pair], [1, pair], [1, one], [2, pair], [0, pair]]) {
    cache.grid = grid
    assert.strictEqual(cache.select(device, p), p)
  }
  assert.deepEqual(pending.map(j => j.desc.fragment.constants.flightGrid), [2, 1, 1])
  assert.ok(pending.every(({ desc }) => desc.layout === layout && desc.fragment.constants.other === 7))
  assert.strictEqual(pending[2].desc.fragment.targets, kept.fragment.targets)
  assert.deepEqual(desc.fragment.constants, { other: 7 })
  const native = {}, reduced = {}
  pending[1].resolve(native)
  pending[2].reject(Error('Unavailable variant'))
  await Promise.resolve()
  cache.grid = 1
  assert.strictEqual(cache.select(device, pair), native)
  assert.strictEqual(cache.select(device, one), one)
  pending[0].resolve(reduced)
  await Promise.resolve()
  assert.strictEqual(cache.select(device, pair), native)
  cache.grid = 2
  assert.strictEqual(cache.select(device, pair), reduced)
  cache.grid = 0
  assert.strictEqual(cache.select(device, pair), pair)
  assert.equal(pending.length, 3)
})

test('the camera starts native at 720p, with a separate recovery threshold at high DPI', () => {
  for (const [w, h] of [[1,1], [1280,720], [1600,900], [1680,1050]])
    assert.equal(selectScale(w, h, w / 2, 'percent67'), 'native')
  assert.equal(selectScale(1920,1080,1300,'native'), 'percent67')
  assert.equal(selectScale(1920,1080,1650,'percent67'), 'percent67')
  assert.equal(selectScale(1920,1080,1650,'native'), 'native')
  assert.equal(selectScale(1920,1080,1920,'percent67'), 'native')
})

test('a toolbar or odd viewport can still leave a usable reconstruction grid', () => {
  for (const [w, h] of [[1280,720], [1279,719], [1366,660], [1193,671], [1500,596]]) {
    // The last two produce exactly 800×450 and a 400-pixel short side.
    for (const [x, y] of [[w,h], [h,w]]) {
      assert.equal(selectScale(x, y, x, 'native'), 'native')
      assert.equal(selectScale(x, y, x, 'native', true), 'percent67')
    }
  }
  for (const [w, h] of [[600,400], [1192,671], [1500,595], [595,1500]])
    assert.equal(selectScale(w, h, w, 'percent67', true, false), 'native')
})

test('2x reconstruction observes the same input floor and requires fresh pressure at 67%', () => {
  for (const [w, h] of [[1280, 720], [1598, 899], [1800, 798]]) {
    assert.equal(selectScale(w, h, w, 'percent67', true, false, true), 'percent67')
    assert.equal(selectScale(h, w, h, 'percent50', true, false, true), 'percent67')
  }
  for (const [w, h] of [[1599, 899], [799, 1799], [1919, 1079]]) {
    assert.equal(selectScale(w, h, w, 'native', true, false, true), 'percent67')
    assert.equal(selectScale(w, h, w, 'percent67', true, false, false), 'percent67')
    assert.equal(selectScale(w, h, w, 'percent67', true, false, true), 'percent50')
    assert.equal(selectScale(w, h, w, 'percent50', false, false), 'percent50')
    assert.equal(selectScale(w, h, w, 'percent50', false, true), 'percent67')
  }
})

test('a pilot can trade fine detail for a second step at 720p, only under sustained pressure', () => {
  const budget = frameBudget(), scale = new AdaptiveScale()
  const tick = (rate,ms=32) => {
    budget.update(1280,720,ms,true)
    return scale.select(1280,720,budget,rate)
  }
  for (let i=0;i<240;i++) tick(false)
  assert.equal(scale.current,'percent67')
  for (let i=0;i<40;i++) assert.equal(tick(true),'percent67','fresh pressure required')
  for (let i=0;i<80;i++) tick(true)
  assert.equal(scale.current,'percent50')
  assert.equal(tick(false),'percent67','restoring detail immediately reinstates the floor')
  for (const [w,h] of [[1280,720],[720,1280],[1279,719]]) {
    assert.equal(selectScale(w,h,w,'native',false,true,false,true),'native')
    assert.equal(selectScale(w,h,w,'percent67',true,false,true,true),'percent50')
  }
  for (const [w,h] of [[1278,720],[1366,718],[718,1366]])
    assert.equal(selectScale(w,h,w,'percent67',true,false,true,true),'percent67')
  assert.equal(selectScale(600,400,600,'percent50',true,false,true,true),'native')
})

test('high DPI pressure and recovery step through both native grids with stable dwell times', async t => {
  let delay = 6
  const budget = frameBudget(), scale = new AdaptiveScale(), changes = []
  let now = 0
  t.mock.method(performance, 'now', () => now)
  const queue = { onSubmittedWorkDone() { now += delay; return Promise.resolve() } }
  const tick = async (ms, width = 1919, height = 1079, stable = true) => {
    const before = scale.current
    budget.update(width, height, ms, true, stable)
    if (scale.select(width, height, budget) !== before) changes.push(scale.current)
    scale.submitted(queue)
    await Promise.resolve()
  }
  for (let i = 0; i < 120; ++i) await tick(48, 1919, 1079, false)
  for (let i = 0; i < 54; ++i) await tick(35)
  assert.deepEqual(changes, ['percent67'])
  for (let i = 0; i < 25; ++i) await tick(35)
  assert.deepEqual(changes, ['percent67', 'percent50'])
  // The first recovery attempt fails. An apparently fast half-size
  // queue must no longer be enough to repeat the promotion.
  delay = 9
  for (let i = 0; i < 1800; ++i) await tick(scale.current === 'percent50' ? 16.67 : 32)
  assert.deepEqual(changes.slice(2), ['percent67', 'percent50'])
  delay = 6
  for (let i = 0; i < 350; ++i) await tick(16.67)
  assert.deepEqual(changes.slice(4), ['percent67', 'native'])
  for (let i = 0; i < 160; ++i) await tick(35)
  assert.equal(scale.current, 'percent50')
  await tick(35, 1280, 720)
  assert.equal(scale.current, 'percent67')
  await tick(35, 640, 360)
  assert.equal(scale.current, 'native')
})

test('a failed native promotion stops repeated grid changes and permits a real recovery', async t => {
  let now = 0, delay = 9.5, frame = 0
  t.mock.method(performance, 'now', () => now)
  const queue = { onSubmittedWorkDone() { now += delay; return Promise.resolve() } }
  const budget = frameBudget(), scale = new AdaptiveScale(), changes = []
  const tick = async ms => {
    frame++
    budget.update(1280, 720, ms, true)
    const before = scale.current
    if (scale.select(1280, 720, budget) !== before) changes.push(frame)
    scale.submitted(queue)
    await Promise.resolve()
  }
  // A native frame takes two presents. The smaller grid sustains 60 Hz
  // and passes the initial queue test, but cannot afford twice the pixels.
  for (let i = 0; i < 1800; i++) await tick(scale.current === 'native' ? 33.33 : 16.67)
  assert.deepEqual(changes, [31, 156, 181])
  assert.equal(scale.current, 'percent67')

  delay = 6
  for (let i = 0; i < 300; i++) await tick(16.67)
  assert.equal(scale.current, 'native')
  assert.equal(changes.length, 4)
  // Sustaining native clears the penalty for an unrelated later scene.
  delay = 9.5
  for (let i = 0; i < 50; i++) await tick(33.33)
  assert.equal(scale.current, 'percent67')
  for (let i = 0; i < 175; i++) await tick(16.67)
  assert.equal(scale.current, 'native')
  assert.equal(changes.length, 6)
})

test('cheap queue completions alone cannot trigger rapid retries after a failed promotion', async t => {
  t.mock.method(performance, 'now', () => 0)
  const queue = { onSubmittedWorkDone: () => Promise.resolve() }
  const budget = frameBudget(), scale = new AdaptiveScale(), changes = []
  for (let frame = 1; frame <= 1800; frame++) {
    const before = scale.current
    budget.update(1366, 660, before === 'native' ? 33.33 : 16.67, true)
    if (scale.select(1366, 660, budget) !== before) changes.push(frame)
    scale.submitted(queue)
    await Promise.resolve()
  }
  assert.deepEqual(changes, [31, 156, 181, 481, 506, 1106, 1131])
  budget.update(1366, 660, 16.67, false)
  assert.equal(scale.select(1366, 660, budget), 'native')
})

test('one pixel of resize keeps the scale but retires even an outstanding queue probe', async t => {
  t.mock.method(performance, 'now', () => 0)
  let complete, probes = 0
  const queue = {
    onSubmittedWorkDone() {
      if (++probes === 5) return new Promise(resolve => { complete = resolve })
      return Promise.resolve()
    },
  }
  const budget = frameBudget(), scale = new AdaptiveScale()
  const tick = async (width, ms = 16.67) => {
    budget.update(width, 720, ms, true)
    scale.select(width, 720, budget)
    scale.submitted(queue)
    await Promise.resolve()
  }
  for (let i = 0; i < 31; i++) await tick(1280, 33.33)
  for (let i = 0; i < 74; i++) await tick(1280)
  assert.equal(probes, 5)
  await tick(1279)
  complete()
  await Promise.resolve()
  for (let i = 0; i < 74; i++) {
    await tick(1279)
    assert.equal(scale.current, 'percent67')
  }
  assert.equal(probes, 10)
  await tick(1279)
  assert.equal(scale.current, 'native')
})

test('isolated stalls, warmup, sustained pressure and ample headroom produce two grid changes', async t => {
  t.mock.method(performance, 'now', () => 0)
  const budget = frameBudget()
  let scale = 'native', changes = 0
  const recovery = new Recovery()
  const frame = (dt, ready = true) => {
    budget.update(1280, 720, dt, true, ready)
    const next = selectScale(1280, 720, budget.size.width, scale, budget.strained, recovery.ready)
    if (scale !== next) changes++
    scale = next
  }
  for (let i=0; i<90; i++) frame(72,false)
  for (let i=0; i<200; i++) frame(i%40 === 0 ? 100 : 16.66)
  assert.equal(scale, 'native')
  for (let i=0; i<33; i++) frame(34)
  assert.equal(scale, 'percent67')
  for (let i=0; i<200; i++) frame(16.66)
  assert.equal(scale, 'percent67')
  let probes = 0
  const queue = { onSubmittedWorkDone() { probes++; return Promise.resolve() } }
  for (let i=0; i<75; i++) {
    recovery.probe(queue)
    await Promise.resolve()
    frame(16.66)
  }
  assert.equal(probes, 5)
  assert.equal(scale, 'native')
  assert.equal(changes, 2)
  assert.equal(selectScale(600, 400, 600, 'native', true), 'native')
})

test('a long run at low resolution never builds up credit for a costly promotion', async t => {
  const recovery = new Recovery()
  let time = 0, clock = 2, waiting, count = 0
  t.mock.method(performance, 'now', () => time)
  const queue = {
    onSubmittedWorkDone() {
      count++
      time += clock
      return new Promise((resolve, reject) => { waiting = { resolve, reject } })
    },
  }
  const frame = () => { for (let i=0; i<15; i++) recovery.probe(queue) }
  for (let i=0; i<20; i++) {
    frame()
    waiting.resolve()
    await Promise.resolve()
  }
  assert.ok(recovery.ready)
  clock = 22
  frame()
  frame()
  assert.equal(count,21)
  waiting.resolve()
  await Promise.resolve()
  assert.equal(recovery.ready,false)
  clock = 3
  for (let i=0; i<2; i++) {
    frame()
    waiting.resolve()
    await Promise.resolve()
  }
  assert.ok(recovery.ready)
  frame()
  waiting.reject(Error('device lost'))
  await Promise.resolve()
  assert.equal(recovery.ready,false)
})

test('navigation light geometry uses finite connected rings and a single shared material', () => {
  const { positions, colours, indices, material } = lensMesh()
  assert.equal(material.blend, true)
  assert.equal(material.unlit, true)
  assert.equal(colours.length * 3, positions.length * 4)
  assert.equal(colours[3], 1)
  assert.ok(colours.at(-1) < .001)
  for (let i = 0; i < indices.length; i += 3) {
    const [a,b,c] = indices.slice(i, i + 3).map(j => j * 3)
    assert.ok((positions[b] - positions[a]) * (positions[c + 1] - positions[a + 1]) >
      (positions[b + 1] - positions[a + 1]) * (positions[c] - positions[a]))
  }
})

if (process.argv.includes('--gpu')) {
  test('paired camera samples match the SDK for translucent lights, cut frames and moving edges', async () => {
    const base = JSON.parse(sdk('shaders/base.json'))
    const original = new Map(unpack(base, base)).get(physical)
    const flight = flightShader(physical, original)
    const cases = await withGPU(compareResolve, [original, flight, shutterShader(physical, flight)])
    assert.deepEqual(cases, ['native', 'reduced', 'cut', 'moving', 'recovery', 'single', 'crown'])
  })

  test('only steady supported detail on a reduced physical camera relaxes history clipping', async () => {
    const base = JSON.parse(sdk('shaders/base.json'))
    const source = flightShader(physical, new Map(unpack(base, base)).get(physical))
    const defaults = {
      scene: 'vec2f(858,483)', display: 'vec2f(1280,720)', temporal: 'vec2f(.88,1.)', depth: 'vec2f(2400,2400)',
      opaque: 'true', support: '1.', spread: '0.', travel: 'vec2f(0.)', low: '.1', high: '.4',
    }
    const accepted = [
      {}, { temporal: 'vec2f(.88,-1.)' }, { travel: 'vec2f(.000002,0.)' }, { low: '64.', high: '80.' },
    ]
    const rejected = [
      { scene: defaults.display },
      { temporal: 'vec2f(0.,1.)' }, { temporal: 'vec2f(.5,1.)' }, // cut, reduced lighting memory
      { temporal: 'vec2f(.88,1.03)' }, { temporal: 'vec2f(.88,-.96)' }, // exposure adaptation
      { depth: 'vec2f(0.,2400.)' }, { depth: 'vec2f(2500.,2400.)' }, { depth: 'vec2f(65000.)' },
      { opaque: 'false' }, { support: '.98' }, { spread: '.02' },
      { travel: 'vec2f(.00002,0.)' }, { travel: 'vec2f(0.,-.00002)' },
      { low: '.399' }, { low: '0.', high: '0.' }, // smooth receiver, extinguished light
    ]
    const checks = [...accepted, ...rejected].map((change, i) => {
      const args = Object.values({ ...defaults, ...change })
      return `checks[${i}] = select(0u, 1u, flightCoverage(${args.join(',')}));`
    })
    const result = await withGPU(async ({ source, checks }) => {
      const { device } = window.fixture
      const module = device.createShaderModule({ code: source + `
        @group(0) @binding(9) var<storage, read_write> checks: array<u32>;
        @compute @workgroup_size(1) fn probeCoverage() { ${checks.join('\n')} }
      ` })
      const pipeline = await device.createComputePipelineAsync({
        layout: 'auto', compute: { module, entryPoint: 'probeCoverage' },
      })
      const size = checks.length * 4
      const storage = device.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC })
      const read = device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ })
      try {
        const encoder = device.createCommandEncoder()
        const pass = encoder.beginComputePass()
        pass.setPipeline(pipeline)
        pass.setBindGroup(0, device.createBindGroup({
          layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 9, resource: { buffer: storage } }],
        }))
        pass.dispatchWorkgroups(1)
        pass.end()
        encoder.copyBufferToBuffer(storage, 0, read, 0, size)
        device.queue.submit([encoder.finish()])
        await read.mapAsync(GPUMapMode.READ)
        return [...new Uint32Array(read.getMappedRange())]
      } finally {
        storage.destroy()
        read.destroy()
      }
    }, { source, checks })
    assert.deepEqual(result, [...accepted.map(() => 1), ...rejected.map(() => 0)])
  })

  test('a real stage depth-tests wing lamps, follows flex and releases only its own resources', async () => {
    const run = await withGPU(async () => {
      const { panel } = await import('/tests/gpu-warmup-browser.mjs')
      const { Pipeline } = await import('/src/sandbox/light/pipeline.ts')
      const { navigation } = await import('/src/sandbox/vessel/navigation.ts')
      const { setReveal } = await import('/src/sandbox/vessel/reveal.ts')
      const { TransformNode } = await import('/node_modules/@babylonjs/core/Meshes/transformNode.js')
      const { scene, engine, canvas, Vector3, device, FreeCamera } = window.fixture
      scene.useRightHandedSystem = true
      scene.clearColor.set(0, 0, 0, 1)
      const root = new TransformNode('wing', scene)
      const camera = scene.activeCamera = new FreeCamera('observer', new Vector3(0,0,4), scene)
      camera.setTarget(Vector3.Zero())
      camera.minZ = .1
      camera.maxZ = 52000
      const pipe = new Pipeline(scene, root)
      const lights = navigation(root, [[[0,0,0],0x41deb8,.55,true]], true)
      if ('mesh' in lights) throw Error('Unexpected standalone mesh in flight')
      while (!pipe.ready()) await new Promise(resolve => setTimeout(resolve, 10))
      const samples = {}
      const submit = device.queue.submit
      let joined = 0
      device.queue.submit = function(buffers) {
        if (buffers.length === 3) joined++
        return submit.call(this, buffers)
      }
      const data = device.createBuffer({ size: 256*256*4, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST })
      const shot = async name => {
        pipe.cut()
        engine.beginFrame()
        pipe.render()
        const texture = engine._context.getCurrentTexture()
        engine._renderEncoder.copyTextureToBuffer({texture}, {buffer:data,bytesPerRow:1024}, [256,256])
        engine.endFrame()
        await data.mapAsync(GPUMapMode.READ)
        const bytes = new Uint8Array(data.getMappedRange())
        let power=0, xMoment=0, yMoment=0
        for (let i = 0; i < 256*256; ++i) {
          const green = Math.max(0,bytes[4*i+1]-5)
          power += green
          xMoment += (i%256)*green
          yMoment += (i>>>8)*green
        }
        data.unmap()
        samples[name] = { power, x: xMoment/(power||1), y:yMoment/(power||1) }
      }
      try {
        lights.update(1)
        await shot('dim')
        lights.update(.08)
        await shot('lit')
        lights.place(() => [1,.5,0])
        await shot('bent')
        lights.place(() => undefined)
        await shot('lost')
        lights.place(p => p)
        await shot('restored')
        setReveal(root, 0)
        await shot('pilot')
        setReveal(root, 1)
        root.setEnabled(false)
        await shot('dormant')
        root.setEnabled(true)
        lights.place(() => [-.85,0,0])
        await shot('open')
        // A real, opaque red panel covers the left half at clip z=.5.
        const shield = panel(scene, false)
        await scene.whenReadyAsync()
        await shot('covered')
        shield.dispose()
        lights.dispose()
        await shot('disposed')
      } finally {
        delete device.queue.submit
        data.destroy()
        lights.dispose()
        pipe.dispose()
      }
      await device.queue.onSubmittedWorkDone()
      const usable = device.createBuffer({ size: 4, usage: GPUBufferUsage.COPY_DST })
      device.queue.writeBuffer(usable, 0, new Uint32Array([1]))
      usable.destroy()
      return { samples, joined, owner: canvas.dataset.renderer, engine: !engine.isDisposed }
    })
    const { samples:s } = run
    assert.equal(run.owner, 'raysynapse')
    assert.equal(run.engine, true)
    assert.equal(run.joined, Object.keys(s).length)
    assert.ok(s.dim.power > 0 && s.lit.power > s.dim.power * 2, JSON.stringify(s))
    assert.ok(s.bent.x > s.lit.x + 45 && s.bent.y < s.lit.y - 20, JSON.stringify(s))
    assert.ok(Math.abs(s.restored.power / s.lit.power - 1) < .15)
    assert.ok(s.open.x < 90 && s.open.power > 500 && s.covered.power < .01 * s.open.power, JSON.stringify(s))
    for (const key of ['lost', 'pilot', 'dormant', 'disposed']) assert.equal(s[key].power, 0, key)
  })
}
