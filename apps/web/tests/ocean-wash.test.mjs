import { test } from 'node:test'
import assert from 'node:assert/strict'
import { frequency, seas } from '../src/sandbox/ocean/liquids.ts'
import { cells, emitters, inlandEmitters, foamLife, particles, span, Wash, waterStrike } from '../src/sandbox/ocean/wash.ts'
import { packWaves, rippleCurrent } from '../src/sandbox/ocean/waves.ts'
import { packPatches, patches } from '../src/sandbox/ocean/cascades.ts'

const still = [0, 0, 0]
const frame = (time, offset = [0, 0], wind = still) => ({ time, offset, wind })
const drive = { kind: 'drive', u: 0, w: 0, force: 0.28, east: 0, south: 0, radius: 1.65 }
const close = (a, b, epsilon = 1e-5) => assert.ok(Math.abs(a - b) < epsilon, `${a} vs ${b}`)

function measure(w, channel = 0) {
  let x = 0,
    z = 0,
    mass = 0
  for (let j = 0; j < cells; j++)
    for (let i = 0; i < cells; i++) {
      const v = w.pixels[4 * (j * cells + i) + channel]
      mass += v
      x += v * (i + 0.5 - cells / 2)
      z += v * (j + 0.5 - cells / 2)
    }
  return {
    mass: mass / 255,
    x: w.east + (x * span) / (cells * mass),
    z: w.south + (z * span) / (cells * mass),
  }
}

function run(hits = [drive], hz = 60) {
  const w = new Wash()
  for (let i = 0; i <= hz; i++) w.update(frame(i / hz), hits, [])
  return w
}

test('Throttle cut releases pressure first. Old drops, bubbles and world positions survive re-ignition.', () => {
  const wake = run()
  const pressure = measure(wake).mass,
    bubbles = measure(wake, 1).mass
  const first = wake.launch.slice(0, 4)
  wake.update(frame(1.5), [], [])
  assert.equal(wake.emitted, false)
  assert.equal(wake.mist, true)
  close(measure(wake).mass / pressure, Math.exp(-0.5 / 0.49), 0.004)
  close(measure(wake, 1).mass / bubbles, Math.exp(-0.5 / foamLife), 0.004)
  wake.update(frame(1.6, [16, -4]), [drive], [])
  assert.equal(wake.emitted, true)
  assert.deepEqual(wake.launch.slice(0, 4), first)
  assert.ok(measure(wake).x > 0 && measure(wake).x < 16)
  for (let i = 2; i <= 6; i++) wake.update(frame(i), [], [])
  assert.equal(wake.mist, false)
  assert.ok(measure(wake, 1).mass > 0)
  for (let i = 7; i <= 100; i++) wake.update(frame(i), [], [])
  assert.equal(wake.active, false)
  assert.equal(measure(wake, 1).mass, 0)
  wake.update(frame(100.1), [drive], [])
  assert.ok(wake.mist)
  assert.equal(wake.impulse[200 * 4 + 1], 0, 'spent particles remain disabled')
})

test('the last exhaust waves stay on the bank after departure and do not skate to a new ignition', () => {
  const w = run([{ ...drive, east:4, south:-2 }])
  const strength = w.stir[3]
  w.update(frame(1.1,[12,3]), [], [])
  close(12+w.stir[0],4)
  close(3+w.stir[1],-2)
  close(w.stir[3],strength*Math.exp(-.1/.6))
  w.update(frame(1.2,[24,6]), [], [])
  close(24+w.stir[0],4)
  close(6+w.stir[1],-2)
  w.update(frame(1.3,[36,9]), [drive], [])
  close(w.stir[0],0)
  close(w.stir[1],0)
  assert.ok(w.stir[3]>0 && w.stir[3]<.2)
})

test('Gust reversals carry airborne drops farther than bubbles. Recentring copies only whole water cells.', () => {
  const w = run()
  const x0 = measure(w, 1).x,
    z0 = measure(w, 1).z
  w.update(frame(1.5, [25.4, -19.1], [12, 0, -4]), [], [])
  close(w.airX, 6)
  close(w.airZ, -2)
  close(measure(w, 1).x - x0, 6 * 0.027)
  close(measure(w, 1).z - z0, -2 * 0.027)
  w.update(frame(2, [0, 0], [-20, 0, 6]), [], [])
  close(w.airX, -4)
  close(w.airZ, 1)
  close(measure(w, 1).x - x0, -4 * 0.027)
  close(measure(w, 1).z - z0, 0.027)
  close(w.east - w.slideX, -4 * 0.027)
  close(w.south - w.slideZ, 0.027)
})

test('A pause leaves the same image. Seek, restart and relocation clear stale impulses.', () => {
  const a = run(),
    b = run()
  a.update(frame(1, [0, 0], [30, 0, -3]), [drive], [])
  assert.equal(a.emitted, false)
  assert.deepEqual(a.launch, b.launch)
  assert.deepEqual(a.pixels, b.pixels)
  assert.equal(a.airX, 0)
  for (const discontinuity of [frame(0.2), frame(20), frame(1, [420, 0])]) {
    const w = run()
    w.update(discontinuity, [drive], [])
    assert.equal(w.active || w.mist || w.emitted, false)
    assert.equal(measure(w).mass + measure(w, 1).mass, 0)
  }
})

test('Emission, drift, pressure and bubble decay stay stable across frame rates. The pool is bounded.', () => {
  const low = run([drive], 24),
    high = run([drive], 144)
  close(measure(low).mass, measure(high).mass, 0.03)
  close(measure(low, 1).mass, measure(high, 1).mass, 0.03)
  assert.deepEqual(low.impulse, high.impulse)
  assert.deepEqual(low.launch, high.launch)
  const w = run([{ ...drive, force: 1 }])
  for (let i = 2; i <= 16; i++) w.update(frame(i), [{ ...drive, force: 1 }], [])
  assert.equal(w.launch.length, 4 * particles)
  assert.equal(w.impulse.length, 4 * particles)
  assert.equal(w.carried.length, 2 * particles)
  assert.equal(w.count, particles)
  assert.ok(w.launch.every((x, i) => i % 4 !== 3 || x >= 12))
})

test('Each droplet starts at the local wave height, in the direction of a real impinging nozzle.', () => {
  const w = new Wash()
  const sea = [0.21, -0.41, 0.78, 0.9, 0.02, 0.1, 0.28, 1.2]
  const h = { ...drive, u: 0.78, w: -0.2, east: 14, south: -4 }
  w.update(frame(0), [], sea)
  w.update(frame(0.25, [0, 0], [4, 0, -7]), [h], sea)
  const [x, y, z, born] = w.launch
  close(y, 0.78 * Math.sin(0.21 * x - 0.41 * z + 0.9) + 0.28 * Math.sin(0.02 * x + 0.1 * z + 1.2))
  assert.ok(w.impulse[0] > 0 && w.impulse[2] < 0)
  close(w.carried[0], born * 4)
  close(w.carried[1], -born * 7)
  assert.ok(measure(w).x > 14)
  assert.ok(measure(w).z < -4)
})

test('A main engine parallel to the sea cannot create a fake ring. Hover and trim can fire alone.', () => {
  const h = Math.SQRT1_2
  const tick = {
    setup: { mission: 'ocean' },
    craft: { state: { position_m: [6371000, 0, 0], fuel_kg: 4300 } },
    air: { support_m: 3, environment: { water: true } },
    pose: { attitude_xyzw: [0, 0, -h, h], jets: [0, 0, 0], rcs_kg: 48 },
    actuators: { main: 1, ventral: 0, trim: [0, 0, 0], vanes: [0, 0] },
    systems: { switches: { rcs: true } },
  }
  const state = { tick, clearance: 6, power: 1 }
  assert.deepEqual(emitters(state), [])
  const fallback = emitters({ ...state, tick: undefined })
  assert.equal(fallback.length, 1)
  tick.actuators.main = 0
  state.power = 0
  tick.actuators.ventral = 0.52
  const hover = emitters(state)
  assert.deepEqual(
    hover.map((h) => h.kind),
    ['lift', 'lift', 'lift', 'lift'],
  )
  tick.actuators.ventral = 0
  tick.actuators.trim = [0, 0.8, 0]
  const trim = emitters(state)
  assert.equal(trim.length,4)
  assert.ok(trim.every(p=>p.kind==='jet' && Math.abs(p.east)>8 && Math.abs(p.south)>2))
  assert.ok(measure(run(hover)).mass > measure(run(trim)).mass)
  assert.ok(measure(run(trim)).mass > 0)
  tick.actuators.trim = still
  tick.pose.jets = [0.76, 0, -0.31]
  assert.ok(emitters(state).some((p) => p.kind === 'jet'))
  tick.air.environment.water = false
  assert.deepEqual(emitters(state), [])
  tick.air.environment.water = true
  assert.deepEqual(emitters({ ...state, contact: { time: 1, speed: 4 } }), [])
})

test('The sea follows deep-water dispersion at long wavelengths without stretching the short-wave clock.', () => {
  const waves = [
    [1, 0, 1, 98, 0],
    [1, 0, 0.5, 24, 2],
  ]
  for (const [i, [, , , length, angle]] of waves.entries()) {
    const c = Math.sqrt((9.81 * length) / (2 * Math.PI))
    const packed = []
    packWaves(packed, { time: 12.75, offset: [12.75 * c, 0], waves })
    close(packed[4 * i + 3], angle)
  }
  // Each patch has its own physical frequency band and may not slow
  // down the short-wave clock by stretching a lower frequency across it.
  for (const { from, to } of patches) {
    assert.ok(frequency(seas.ocean, from) >= Math.sqrt(9.81 * from))
    assert.ok(frequency(seas.ocean, to) > frequency(seas.ocean, from))
  }
})

test('A late gust cannot translate the texture by the whole flight age. Ripples follow chart displacement once.', () => {
  const flow = rippleCurrent()
  const f = frame(40_000, [0, 0], [4, 0, 6])
  flow(f)
  const later = frame(40_000.125, [0, 0], [-8, 0, 4])
  assert.deepEqual(flow(later), [-1, 0, 0.5])
  assert.deepEqual(flow(later), [-1, 0, 0.5])
  const state = { ...later, tick: { air: { environment: { transport_m: [200, 0, -6] } } } }
  assert.deepEqual(flow(state), [200, 0, -6])
  const a = [],
    b = []
  packPatches(a, state.offset)
  packPatches(b, [0.125, 0])
  for (let i = 0; i < patches.length; i++) {
    const delta = b[4 * i] + b[4 * i + 2] - a[4 * i] - a[4 * i + 2]
    close(delta, 0.125 / patches[i].metres)
  }
})

test('Fine ripples preserve chart phase at remote sites and through periodic wraparound.', () => {
  const world = [-81197.28, 44081.12]
  const anchored = (offset) => {
    const out = []
    packPatches(out, offset)
    assert.equal(out.length, patches.length * 4)
    return patches.flatMap(({ metres }, i) => {
      const u = (world[0] - offset[0]) / metres, v = (world[1] - offset[1]) / metres
      const x = world[0] / metres, y = world[1] / metres
      return [u - v / Math.sqrt(3), v * 2 / Math.sqrt(3)].map((axis, j) => {
        const at = out[4 * i + j] + out[4 * i + 2 + j] + axis
        const exact = j ? y * 2 / Math.sqrt(3) : x - y / Math.sqrt(3)
        close(at - exact, Math.round((at - exact) / 4093) * 4093, 1e-9)
        return Math.cos(at * 2 * Math.PI)
      })
    })
  }
  const a = anchored([0, 0]),
    b = anchored([world[0] - 10, world[1] + 44])
  for (let i = 0; i < a.length; i++) close(a[i], b[i], 1e-8)
})

test('liquid surfaces and spray consume the spray history after lift cuts, including observed frames', async t => {
  const { registerHooks } = await import('node:module')
  const { readFileSync } = await import('node:fs')
  const { NullEngine } = await import('@babylonjs/core/Engines/nullEngine.js')
  const { Scene } = await import('@babylonjs/core/scene.js')
  const { Vector3 } = await import('@babylonjs/core/Maths/math.vector.js')
  const { observeAirframe } = await import('../src/sandbox/transmission/observation.ts')
  // A null engine has no deferred render target. Supply just its weather
  // frame to exercise the production liquid and spray bindings.
  const hooks = registerHooks({
    resolve(name, context, next) {
      if (context.parentURL?.includes('/src/sandbox/')) {
        if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
        if (/^\.\.?\//.test(name) && !/[.](ts|js|json)$/.test(name)) name += '.ts'
      }
      return next(name, context)
    },
    load(url, context, next) {
      if (url.endsWith('/sandbox/light/pipeline.ts'))
        return { format: 'module', shortCircuit: true, source: 'export const pipelineOf = s => s.metadata?.light' }
      if (url.endsWith('/sandbox/ocean/index.ts'))
        return {
          format: 'module-typescript',
          shortCircuit: true,
          source: 'import.meta.env = { DEV: false }\n' + readFileSync(new URL(url), 'utf8'),
        }
      return next(url, context)
    },
  })
  const { createOcean } = await import('../src/sandbox/ocean/index.ts').finally(() => hooks.deregister())
  const { WaveMaps } = await import('../src/sandbox/ocean/mipmaps.ts')
  // The wash map has its own upload, independent of the spectral mips.
  t.mock.method(WaveMaps.prototype, 'upload', () => {})
  for (const sea of [seas.ocean, seas.estuary]) {
    const engine = new NullEngine()
    const scene = new Scene(engine)
    scene.metadata = { light: { frame: { weather: { rain: 0 } } } }
    const ocean = createOcean(scene, sea)
    try {
      const water = scene.getMaterialByName('Swell and whitecaps')
      const spray = scene.getMeshByName('Entrained water')
      const [map] = spray.material.getActiveTextures()
      assert.ok(water.getActiveTextures().includes(map))
      assert.ok(water.options.samplers.includes('washMap'))
      assert.ok(water.options.uniforms.includes('detailGrain'))
      assert.match(water.shaderPath.fragmentSource, /stays\(\.8\/2\.3,dist\)/)
      assert.match(water.shaderPath.vertexSource, /marks\(plane\)/)
      assert.match(water.shaderPath.fragmentSource, /marks\(p\)/)
      assert.match(spray.material.shaderPath.fragmentSource, /textureSampleLevel\(washMap,washMapSampler,/)
      let pixels
      const upload = map.update.bind(map)
      map.update = (bytes) => {
        pixels = bytes.slice()
        upload(bytes)
      }
      const h = Math.SQRT1_2
      function advance(time, ventral) {
        const wind = [4, 0, -1]
        observeAirframe({
          setup: { mission: 'ocean' },
          craft: { state: { time_s: time, position_m: [6371000, 0, 0], fuel_kg: 4300 } },
          air: { support_m: 3, environment: { water: true, wind_m_s: wind } },
          pose: { attitude_xyzw: [0, 0, -h, h], jets: [0, 0, 0], rcs_kg: 48 },
          actuators: { main: 0, ventral, trim: [0, 0, 0], vanes: [0, 0] },
          systems: { switches: { rcs: true } },
        })
        ocean.update({ time, wind, offset: [0, 0], clearance: 6, power: 0, waves: [], sun: Vector3.Up() })
      }
      advance(0, 0)
      advance(0.25, 0.8)
      assert.ok(spray.isEnabled())
      const before = { pixels, east: 0, south: 0 }
      assert.equal(spray.getTotalVertices(),4)
      assert.ok(spray.forcedInstanceCount > 0 && spray.forcedInstanceCount < particles)
      assert.ok(spray.getVertexBuffer('launch').getIsInstanced())
      const drops = spray.getVertexBuffer('launch').getData().slice()
      advance(0.75, 0)
      assert.ok(spray.isEnabled())
      assert.deepEqual(spray.getVertexBuffer('launch').getData(), drops)
      const after = { pixels, east: 0, south: 0 }
      close(measure(after).mass / measure(before).mass, Math.exp(-0.5 / 0.49), 0.008)
      close(measure(after, 1).mass / measure(before, 1).mass, Math.exp(-0.5 / (3 * sea.foams)), 0.008)
    } finally {
      ocean.dispose()
      scene.dispose()
      engine.dispose()
    }
  }
})

test('Foam from exhaust stays graded, outlives the thrust and lies where the ship was.', () => {
  const weak = run([{ ...drive, kind: 'jet', force: 0.02 }], 60)
  const strong = run([drive], 60)
  const most = (w) => w.pixels.reduce((m, v, i) => (i % 4 === 1 ? Math.max(m, v) : m), 0)
  assert.ok(most(weak) > 60 && most(weak) < 0.75 * most(strong))
  // A hover that lasts ten times as long whips up no more than its strength allows.
  const long = new Wash()
  for (let i = 0; i <= 600; i++) long.update(frame(i / 60), [{ ...drive, kind: 'jet', force: 0.02 }], [])
  assert.ok(most(long) < 0.75 * most(strong))
  const jet = [{ east: 0, south: 0, height: 14, push: 447 }]
  const w = new Wash()
  for (let i = 0; i <= 60; i++) w.update(frame(i / 30), [], [], jet)
  const fresh = measure(w, 1)
  assert.ok(w.stir[3] > 0.5)
  for (let i = 1; i <= 200; i++) w.update(frame(2 + i / 20, [i * 0.2, 0]), [], [])
  const left = measure(w, 1)
  assert.ok(left.mass > 0.5 * fresh.mass && Math.abs(left.x) < 1.5)
  assert.ok(w.stir[3] < 0.01)
})


function planing() {
  // At +X on the equator, the nose points east and starboard is south.
  const h = Math.SQRT1_2
  const tick = {
    setup: { vehicle:'kestrel' },
    craft: { state: { position_m:[6371000,0,0], fuel_kg:4100 } },
    air: {
      environment:{ water:true, speed_m_s:36 },
      ditching: { speed_m_s:36, side_m_s:0, pitch_rad:.1, bank_rad:0,
        load:1, draft_m:.6, impact_m_s:0, settled:false, capsized:false },
    },
    actuators: { main:0, ventral:0, trim:still, vanes:[0,0] },
    pose: { attitude_xyzw:[h,h,0,0], jets:still, rcs_kg:0 },
    systems: { gear:0, switches:{rcs:false} },
  }
  return { tick, clearance:2.2, power:0 }
}

test('the unpowered planing hull pushes spray out from both sides, biased by bank and sideslip', () => {
  const s = planing(), d = s.tick.air.ditching
  const [port,right] = emitters(s)
  assert.equal(port.kind,'hull')
  assert.equal(right.kind,'hull')
  assert.ok(port.east<0 && port.south<0 && right.south>0)
  assert.ok(port.u>0 && port.w<0 && right.u>0 && right.w>0)
  close(port.force,right.force)
  d.bank_rad = .12
  const lowered = emitters(s)
  assert.ok(lowered[0].force>port.force && lowered[1].force<right.force)
  close(lowered[0].force+lowered[1].force,port.force+right.force)
  d.bank_rad = 0
  d.side_m_s = 1
  assert.ok(emitters(s)[1].force>right.force)
  d.side_m_s = 0
  d.speed_m_s = 3
  assert.ok(emitters(s)[1].force<.12*right.force)
  d.speed_m_s = 0
  assert.deepEqual(emitters(s),[])
  d.speed_m_s = 36
  d.draft_m = d.load = 0
  assert.deepEqual(emitters(s),[])
  d.draft_m = .6
  s.tick.air.environment.water = false
  assert.deepEqual(emitters(s),[])
})

test('the gear-up wake stays in water coordinates across frame rates and fades after flotation', () => {
  const s = planing(), hits = emitters(s)
  function crossing(hz) {
    const w = new Wash()
    for (let i=0; i<=hz; i++) w.update(frame(i/hz,[36*i/hz,0]),hits,[])
    return w
  }
  const a = crossing(30), b = crossing(120)
  assert.ok(a.count>100 && a.count<=particles && a.count===b.count)
  assert.ok(a.mist && a.active && a.stir[3]===0)
  for (let i=0; i<a.count*4; i+=4) {
    assert.ok(a.launch[i+2]*a.impulse[i+2]>0)
    assert.ok(a.launch[i] < 36*a.launch[i+3])
  }
  const before = measure(a,1), fast = measure(b,1)
  assert.ok(before.mass>10 && before.x>10 && before.x<20)
  close(before.mass/fast.mass,1,.02)
  close(before.x,fast.x,.3)
  close(before.z,0,.001)
  const air = s.tick.air
  air.landed = air.ditching.settled = true
  assert.equal(waterStrike(air,1),undefined)
  assert.deepEqual(emitters(s),[])
  const held = a.pixels.slice()
  a.update(frame(1,[36,0]),[],[])
  assert.deepEqual(a.pixels,held)
  for (let time=2; time<=6; time++) a.update(frame(time,[36,0]),emitters(s),[])
  assert.ok(!a.mist && !a.emitted && measure(a,1).mass>0)
  close(measure(a,1).mass/before.mass,Math.exp(-5/foamLife),.004)
  air.landed = air.ditching.settled = false
  air.crashed = air.ditching.capsized = true
  air.ditching.impact_m_s = 19
  assert.deepEqual(waterStrike(air,3),{time:3,speed:19})
  assert.deepEqual(emitters(s),[])
  delete air.ditching
  assert.deepEqual(waterStrike(air,4),{time:4,speed:36})
  air.environment.water = false
  assert.equal(waterStrike(air,5),undefined)
})

test('sparse wake updates clear vacated texels without touching the spray noise channels', () => {
  const w = new Wash()
  const pixels = w.pixels
  for (let k=0; k<pixels.length; k+=4) {
    pixels[k+2] = k%251
    pixels[k+3] = k%197
  }
  const noise = pixels.slice()
  const hits = emitters(planing())
  w.update(frame(0),[],[])
  w.update(frame(.25),hits,[])
  const first = measure(w,1)
  assert.ok(first.mass>1)
  for (const [time,east,south] of [[.27,47,-56],[.29,-31,28],[.31,0,0]]) {
    w.update(frame(time,[east,south]),[],[])
    const left = measure(w,1)
    close(left.x,first.x,.02)
    close(left.z,first.z,.02)
    close(left.mass/first.mass,Math.exp(-(time-.25)/foamLife),.003)
  }
  // The old spot leaves the texture without triggering the seek reset.
  w.update(frame(.33,[300,0]),[],[])
  assert.equal(measure(w,1).mass+measure(w,0).mass,0)
  w.update(frame(.35,[302,0]),hits,[])
  assert.ok(measure(w,1).x>290)
  for (let k=0; k<pixels.length; k+=4) {
    if (pixels[k+2]!==noise[k+2] || pixels[k+3]!==noise[k+3]) assert.fail('noise at '+k)
  }
})

test('a gliding hull disturbs only the upper water body, with no marks projected onto a lower sea', () => {
  const s = {...planing(),...frame(0,[76,-28])}
  const ocean = emitters(s)
  s.tick.air.environment.pool_m = .84
  assert.deepEqual(emitters(s),[])
  assert.deepEqual(inlandEmitters(s,()=>.84),ocean)
  const marsh = inlandEmitters(s,(_x,z)=>z<-28?.12:0)
  assert.equal(marsh.length,1)
  close(marsh[0].force,ocean[0].force*.5)
  s.tick.air.ditching.settled = true
  assert.deepEqual(inlandEmitters(s,()=>.84),[])
})

test('a bank between lift jets takes spray only on the liquid side, at the actual surface height', () => {
  const s = {...planing(),...frame(0,[119,411]),clearance:7}
  delete s.tick.air.ditching
  s.tick.air.environment.water = false
  s.tick.actuators.ventral = .7
  const pool = (x,z)=>x>119 && z<411 ? .61:0
  const hits = inlandEmitters(s,pool)
  assert.equal(hits.length,1)
  assert.equal(hits[0].kind,'lift')
  const w = new Wash(4)
  const level=(x,z)=>pool(x,z)>0?147+.008*(x-119):undefined
  for(let i=0;i<=60;i++)w.update({...s,time:i/60},hits,[],[],level)
  assert.ok(w.mist && w.active && w.count>15)
  for(let i=0;i<w.count*4;i+=4){
    const x=w.launch[i]+w.originX, z=w.launch[i+2]+w.originZ
    assert.ok(pool(x,z)>0)
    close(w.launch[i+1],level(x,z),.0001)
  }
  const foam = measure(w,1)
  assert.ok(foam.x>119 && foam.z<411)
  w.restart()
  w.update(s,[],[],[],level)
  assert.equal(w.count,0)
  assert.equal(w.active,false)
  assert.equal(measure(w,1).mass,0)
})
