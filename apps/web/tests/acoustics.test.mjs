import { test } from 'node:test'
import assert from 'node:assert/strict'
import { preset, RADIUS } from '../src/sandbox/simulation/schema.ts'
import { spin } from '../src/sandbox/simulation/frames.ts'
import { audibleJets, audibleThrust, listen, layers } from '../src/sandbox/acoustics/flight.ts'
import { events } from '../src/sandbox/acoustics/events.ts'
import { recordings } from '../src/sandbox/acoustics/library.ts'
import { impulse } from '../src/sandbox/acoustics/space.ts'

function tick(mission = 'spaceport', time = 0) {
  const altitude = 300
  return {
    setup: preset(mission),
    craft: {
      altitude_m: altitude,
      thrust_n: 0,
      impact: false,
      state: {
        position_m: [RADIUS + altitude, 0, 0],
        velocity_m_s: [-6, (RADIUS + altitude) * spin + 90, 0],
        time_s: time,
      },
    },
    pose: { attitude_xyzw: [0, 0, 0, 1], omega_rad_s: [0, 0, 0], jets: [0, 0, 0] },
    air: {
      ground_m: 180,
      airspeed_m_s: 90,
      dynamic_pressure_pa: 4200,
      heat_w: 1250,
      thermal: { skin_k: 295 },
      horizontal_m_s: 2.1,
      landed: false,
      crashed: false,
      environment: {
        offset_m: [-1300, 0],
        water: mission === 'ocean',
        wave_speed_m_s: 0,
        speed_m_s: 3.8,
        relative_air_m_s: [-6, 90, 10],
        wind_m_s: [0, 0, 10],
        temperature_k: 285,
        precipitation: 0.52,
      },
    },
  }
}
const sounds = (a, b, active = true) => events(a, b, active).hits.map((h) => h.sound)

test('stale air and heat after skip-out cannot make exterior sounds in vacuum', () => {
  const t = tick('entry')
  t.craft.altitude_m = 125000
  t.air.heat_w = 21e6
  t.air.thermal.skin_k = 990
  t.air.environment.water = true
  const f = listen(t, true)
  assert.ok(!f.air && !f.heat && !f.rain && !f.sea)
  assert.ok(Object.values(layers(f, false)).every((l) => l.gain === 0))
  t.craft.thrust_n = 190000
  const loaded = listen(t, true)
  assert.ok(loaded.strain > 0.4 && !loaded.wash)
  assert.equal(layers(loaded, false).air.gain, 0)
})

test('wind in chart coordinates and air velocity in inertial coordinates follow the listener', () => {
  const t = tick()
  const before = structuredClone(t)
  const cab = layers(listen(t, true), false),
    external = layers(listen(t, false), false)
  assert.deepEqual(t, before)
  assert.ok(cab.wind.pan > 0.5 && cab.air.pan > 0)
  assert.ok(cab.air.tone < external.air.tone && cab.rain.gain < external.rain.gain)
  assert.ok(cab.rattle.gain > external.rattle.gain)
  t.pose.attitude_xyzw = [1, 0, 0, 0]
  const reversed = layers(listen(t, true), false)
  assert.equal(reversed.wind.pan, -cab.wind.pan)
  assert.equal(reversed.air.pan, -cab.air.pan)
  assert.equal(reversed.rain.gain, cab.rain.gain)
})

test('snow, blowing grit, rain and spray respond to local weather, altitude and exhaust', () => {
  const snow = tick('ice'),
    dust = tick('dustport'),
    water = tick('ocean')
  snow.air.environment.temperature_k = 258
  dust.air.environment.precipitation = 0
  dust.air.environment.wind_m_s = [20, 0, 0]
  dust.air.environment.dust_kg_m3 = 2e-5
  const winter = listen(snow, true),
    desert = listen(dust, true),
    storm = listen(water, true)
  assert.ok(winter.snow > 0.5 && !winter.rain && !winter.grit)
  assert.ok(desert.grit > 0.4 && !desert.rain && !desert.snow)
  assert.ok(storm.rain > 0.5 && !storm.grit)
  water.craft.altitude_m = 188
  water.craft.thrust_n = 175000
  const close = listen(water, true)
  assert.ok(layers(close, false).water.gain > layers(storm, false).water.gain * 2)
  // Still in the atmospheric mixing layer, but above the cloud.
  water.air.environment.cloud_base_m = 800
  water.air.environment.cloud_top_m = 1520
  water.craft.altitude_m = 1600
  assert.equal(listen(water, true).rain, 0)
  snow.craft.altitude_m = dust.craft.altitude_m = 7000
  assert.equal(listen(snow, true).snow, 0)
  assert.equal(listen(dust, true).grit, 0)
})

test('plasma, dynamic pressure and transonic buffet peak independently', () => {
  const t = tick('entry')
  t.craft.altitude_m = 44100
  delete t.air.environment
  Object.assign(t.air, { airspeed_m_s: 5841, dynamic_pressure_pa: 39039, heat_w: 24.86e6 })
  const plasma = layers(listen(t, true), false)
  Object.assign(t.air, { airspeed_m_s: 3919, dynamic_pressure_pa: 58736, heat_w: 13.79e6 })
  const q = layers(listen(t, true), false)
  assert.ok(plasma.reentry.gain > q.reentry.gain && plasma.buffet.gain < q.buffet.gain)
  Object.assign(t.air, { airspeed_m_s: 301, dynamic_pressure_pa: 5100, heat_w: 0 })
  const transonic = listen(t, true)
  t.air.airspeed_m_s = 106
  assert.ok(transonic.buffeting > listen(t, true).buffeting * 1.9)
  assert.equal(transonic.heat, 0)
})

test('ambient port source recedes, changes pitch on a pass and is screened inside a bay', () => {
  const t = tick()
  const approaching = listen(t, true)
  t.air.environment.offset_m = [1300, 0]
  const departing = listen(t, true)
  assert.ok(approaching.doppler > 1 && departing.doppler < 1)
  t.air.environment.offset_m = [18200, 0]
  assert.ok(listen(t, true).port < approaching.port * 0.04)
  t.air.environment.offset_m = [16, 0]
  const b = { inside: true, open: 0, lift: 0, distance: 10, pan: -0.85 }
  const sheltered = listen(t, true, b)
  assert.ok(sheltered.rain < listen(t, true).rain * 0.1)
  const indoor = layers(sheltered, true)
  assert.ok(indoor.hydraulics.gain > 0.3 && indoor.hydraulics.pan < 0)
  assert.equal(layers(sheltered, false).hydraulics.gain, 0)
})

test('the launch works, mass driver and smelters have separate fixed sound sources', () => {
  const rates = []
  for (const [mission, x, z] of [
    ['spaceport', -819, 399],
    ['snowport', -1150, -145],
    ['dustport', 374, -85],
  ]) {
    const t = tick(mission)
    t.craft.state.velocity_m_s = [0, spin * t.craft.state.position_m[0], 0]
    t.air.environment.offset_m = [x, z + 140]
    const a = layers(listen(t, false), false).machinery
    t.air.environment.offset_m = [x, z - 140]
    const b = layers(listen(t, false), false).machinery
    assert.ok(a.pan > 0.4 && b.pan < -0.4)
    assert.equal(a.gain, b.gain)
    t.air.environment.offset_m = [x + 3000, z]
    assert.ok(layers(listen(t, false), false).machinery.gain < 0.1 * a.gain)
    rates.push(a.rate)
  }
  assert.equal(new Set(rates).size, 3)
})

test('contact uses deck-relative speed, fires once even paused, and resets silently on restore', () => {
  const t = tick('ocean'),
    flying = listen(t, true)
  t.air.landed = true
  t.air.environment.wave_speed_m_s = -2.2
  const landed = listen(t, true)
  assert.equal(landed.impact, 3.8)
  assert.deepEqual(sounds(flying, landed, false), ['plate', 'splash', 'creak'])
  assert.deepEqual(sounds(landed, landed, false), [])
  assert.deepEqual(sounds(undefined, landed, false), [])
  assert.deepEqual(sounds({ ...flying, time: 30 }, landed, false), [])
  assert.deepEqual(sounds({ ...flying, seed: 611 }, landed, false), [])
  t.air.environment.speed_m_s = 44
  t.air.landed = false
  t.air.crashed = true
  const crash = listen(t, true)
  const splash = (f) => events(flying, f, false).hits.find((h) => h.sound === 'splash')
  assert.ok(splash(crash).gain > splash(landed).gain)
  assert.ok(!sounds(flying, crash).includes('skid'))
})

test('suspension, skid, dry crash and thermal failure have distinct sequences', () => {
  const t = tick('landing')
  delete t.air.environment
  t.craft.state.velocity_m_s = [-2, (RADIUS + 300) * spin, 0]
  const flying = listen(t, true)
  t.air.landed = t.air.on_pad = true
  const landed = listen(t, true)
  assert.equal(landed.impact, 2)
  const soft = sounds(flying, landed, false)
  assert.ok(soft.includes('touchdown') && soft.includes('skid') && soft.includes('suspension'))
  t.air.landed = false
  t.air.crashed = true
  const hard = sounds(flying, listen(t, true), false)
  assert.ok(hard.includes('crash') && !hard.includes('touchdown') && !hard.includes('splash'))
  t.air.crashed = false
  t.air.failed = true
  assert.deepEqual(sounds(flying, listen(t, true), false), ['creak', 'plate', 'clank'])
})

test('door and lift have separate motion edges under a stopped physics clock', () => {
  const t = tick()
  const state = (open, lift = 0) => listen(t, true, { distance: 9, inside: true, open, lift, pan: 0.7 })
  const closed = state(0),
    opening = state(0.2),
    open = state(1)
  assert.deepEqual(sounds(closed, opening), ['bay'])
  assert.deepEqual(sounds(closed, opening, false), [])
  assert.ok(events(opening, state(0.4), true).moving)
  assert.deepEqual(sounds(opening, open), ['latch', 'plate'])
  t.air.landed = true
  const start = state(1),
    moving = state(1, 0.3),
    parked = state(1, 1)
  assert.deepEqual(sounds(start, moving, false), ['bay'])
  assert.deepEqual(sounds(moving, parked, false), ['latch', 'plate'])
  assert.deepEqual(events(parked, parked, false), { moving: false, hits: [] })
})

test('seeded canopy and hardware strikes survive a render-rate change with no backlog after warp', () => {
  const t = tick()
  t.air.thermal.skin_k = 870
  t.air.dynamic_pressure_pa = 49000
  function record(hz) {
    const hits = []
    const f = listen(t, true)
    for (let i = 1; i <= hz * 12; i++)
      hits.push(...events({ ...f, time: (i - 1) / hz }, { ...f, time: i / hz }, true).hits)
    return hits
  }
  const at60 = record(60)
  assert.ok(
    at60.length > 35 &&
      at60.some((h) => h.sound === 'glass') &&
      at60.some((h) => h.sound === 'thermal'),
  )
  assert.deepEqual(record(90), at60)
  const f = listen(t, true)
  assert.deepEqual(sounds(f, { ...f, time: 300 }), [])
})

test('ship and glass modes are repeatable, bounded and decay fully at common device rates', () => {
  for (const sampleRate of [44100, 48000])
    for (const surface of ['plate', 'glass']) {
      const ctx = {
        sampleRate,
        createBuffer(_, n) {
          const data = new Float32Array(n)
          return { getChannelData: () => data }
        },
      }
      const data = impulse(ctx, surface).getChannelData(0)
      assert.deepEqual(data, impulse(ctx, surface).getChannelData(0))
      assert.equal(data[0], 0)
      assert.ok(data.every((x) => Math.abs(x) < 0.94) && data.some((x) => Math.abs(x) > 0.9))
      assert.ok(data.slice(-48).every((x) => Math.abs(x) < 0.001))
    }
})

test('sample zones share a fetch and decode, tolerate a missing file and reject bad ranges', async (t) => {
  const clip = { file: 'sheet.mp3', start: 0.12, duration: 1, gain: 1, loop: true }
  const clips = {
    air: clip,
    wind: { ...clip, start: 1.3 },
    rain: { ...clip, start: 5 },
    grit: { ...clip, file: '../grit.mp3' },
    sleet: { ...clip, file: 'absent.mp3' },
  }
  const loaded = [],
    fetched = [],
    warnings = []
  let count = 0
  t.mock.method(globalThis, 'fetch', async (url) => {
    fetched.push(url)
    return url.endsWith('json')
      ? Response.json({ version: 1, clips })
      : new Response('audio', { status: url.endsWith('absent.mp3') ? 404 : 200 })
  })
  t.mock.method(console, 'warn', (...args) => warnings.push(args))
  const library = recordings(
    {
      async decodeAudioData() {
        count++
        return { duration: 3, sampleRate: 44100 }
      },
    },
    (id) => loaded.push(id),
  )
  assert.equal(fetched.length, 0)
  for (const name of [...Object.keys(clips), 'air', 'water']) library.request(name)
  await library.ready()
  assert.equal(fetched.length, 3)
  assert.deepEqual(loaded, ['air', 'wind'])
  assert.equal(count, 1)
  assert.equal(library.get('air').buffer, library.get('wind').buffer)
  assert.equal(warnings.length, 1)
  library.close()
  assert.equal(library.get('air'), undefined)
})

test('a decode that finishes after disposal cannot revive a sound', async (t) => {
  const clip = { file: 'wind.mp3', start: 0.1, duration: 1, gain: 1, loop: true }
  t.mock.method(globalThis, 'fetch', async (url) =>
    url.endsWith('json') ? Response.json({ version: 1, clips: { wind: clip } }) : new Response('x'),
  )
  const decoding = Promise.withResolvers(),
    ready = Promise.withResolvers()
  const library = recordings(
    {
      decodeAudioData() {
        decoding.resolve()
        return ready.promise
      },
    },
    () => assert.fail('late start'),
  )
  library.request('wind')
  const pending = library.ready()
  await decoding.promise
  library.close()
  ready.resolve({ duration: 2, sampleRate: 44100 })
  await pending
  assert.equal(library.get('wind'), undefined)
})

// GRAVITY_AUDIO_CHECK=1 node --test tests/acoustics.test.mjs
// Browser audio is an opt-in integration check, like the visual captures.
// Offline rendering exercises real MP3 decoding, spatial nodes and automation
// without requiring a system audio device or duplicating the game mixer.
if (process.env.GRAVITY_AUDIO_CHECK === '1')
  test(
    'Chrome renders the field library, perspective, impacts and silence',
    { timeout: 120000 },
    async (t) => {
      const { createServer } = await import('vite')
      const { chromium } = await import('playwright')
      const { fileURLToPath } = await import('node:url')
      const server = await createServer({
        root: fileURLToPath(new URL('../', import.meta.url)),
        configFile: false,
        logLevel: 'error',
        cacheDir: fileURLToPath(new URL('../../../.local/resonance/vite/', import.meta.url)),
        server: { host: '127.0.0.1', port: 0, hmr: false },
        optimizeDeps: { noDiscovery: true },
      })
      let browser
      t.after(async () => {
        await browser?.close()
        await server.close()
      })
      await server.listen()
      browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER ?? 'chrome' })
      const page = await browser.newPage()
      const faults = []
      page.on('pageerror', (error) => faults.push(error.message))
      page.on('console', (line) => {
        if (['warning', 'error'].includes(line.type())) faults.push(line.text())
      })
      await page.route('**/mix.html', (route) =>
        route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Audio test</title>' }),
      )
      await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/mix.html')
      const clips = await page.evaluate(
        async ({ orbit, wind, entry, wet, pad }) => {
          const { soundscape } = await import('/src/sandbox/acoustics/index.ts')
          const rate = 48000
          const ctx = new OfflineAudioContext(2, rate * 6, rate)
          const sink = soundscape(ctx, ctx.destination)
          sink.frame(wet, true, true)
          sink.play(true)
          orbit.craft.altitude_m = 420000
          sink.frame(orbit, true, false)
          await sink.ready()
          const orbitLoads = performance
            .getEntriesByType('resource')
            .filter((r) => r.name.includes('/audio/field/')).length
          wind.air.dynamic_pressure_pa = 0
          wind.air.environment.precipitation = 0
          wind.air.environment.wind_m_s = [0, 0, 24]
          entry.craft.altitude_m = 44500
          delete entry.air.environment
          Object.assign(entry.air, { airspeed_m_s: 5500, dynamic_pressure_pa: 46000, heat_w: 23e6 })
          const bay = { inside: true, distance: 11, open: 1, lift: 0, pan: 0.44 }
          sink.frame(wind, true, false)
          await sink.ready()
          const schedule = [
            [0.5, () => sink.play(false)],
            [
              0.8,
              () => {
                sink.play(true)
                wind.pose.attitude_xyzw = [1, 0, 0, 0]
                sink.frame(wind, true, false)
              },
            ],
            [1.3, () => sink.frame(entry, true, true)],
            [2, () => sink.frame(wet, true, true)],
            [
              2.5,
              () => {
                wet.craft.state.time_s = 0.5
                wet.air.crashed = true
                wet.air.environment.speed_m_s = 46
                sink.frame(wet, false, true)
              },
            ],
            [3.1, () => sink.reset()],
            [3.4, () => sink.frame(wet, false, true)],
            [3.8, () => sink.frame(pad, true, false, bay)],
            [
              4.3,
              () => {
                pad.air.landed = true
                pad.craft.state.time_s = 0.5
                sink.frame(pad, false, false, bay)
              },
            ],
            [4.8, () => sink.frame(pad, false, false, { ...bay, lift: 0.4 })],
            [5.3, () => sink.play(false)],
          ]
          const changes = schedule.map(([at, apply]) =>
            ctx.suspend(at).then(async () => {
              try {
                apply()
                await sink.ready()
              } finally {
                await ctx.resume()
              }
            }),
          )
          const [audio] = await Promise.all([ctx.startRendering(), ...changes])
          sink.close()
          sink.close()
          const L = audio.getChannelData(0),
            R = audio.getChannelData(1)
          function stats(from, to) {
            const a = Math.round(from * rate),
              b = Math.round(to * rate)
            let left = 0,
              right = 0,
              peak = 0
            for (let i = a; i < b; i++) {
              left += L[i] * L[i]
              right += R[i] * R[i]
              peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]))
            }
            return { left: Math.sqrt(left / (b - a)), right: Math.sqrt(right / (b - a)), peak }
          }
          return {
            orbitLoads,
            right: stats(0.18, 0.48),
            muted: stats(0.68, 0.79),
            left: stats(1, 1.28),
            entry: stats(1.51, 1.99),
            water: stats(2.56, 3.07),
            restore: stats(3.38, 3.75),
            deck: stats(4.31, 4.6),
            lift: stats(4.93, 5.23),
            off: stats(5.52, 5.98),
            all: stats(0, 6),
          }
        },
        {
          orbit: tick('station'),
          wind: tick('meadow'),
          entry: tick('entry'),
          wet: tick('ocean'),
          pad: tick('spaceport'),
        },
      )
      t.diagnostic(JSON.stringify(clips, (_, v) => (typeof v === 'number' ? Number(v.toFixed(5)) : v)))
      assert.deepEqual(faults, [])
      assert.equal(clips.orbitLoads, 0)
      assert.ok(
        clips.right.right > clips.right.left * 1.45 && clips.left.left > clips.left.right * 1.45,
      )
      for (const key of ['muted', 'restore', 'off']) assert.ok(clips[key].peak < 0.0001, key)
      for (const key of ['entry', 'water', 'lift', 'deck'])
        assert.ok(clips[key].left > 0.006 && clips[key].right > 0.006, key)
      assert.ok(Number.isFinite(clips.all.peak))
    },
  )

test('engine and RCS sounds end when the feed closes even with a recorded last pulse',()=>{
  const t = tick()
  t.pose.jets = [.5,0,0]
  t.pose.rcs_kg = 1
  t.craft.thrust_n = 100000
  t.craft.state.fuel_kg = 1
  t.systems = {switches:{rcs:true}}
  assert.equal(listen(t,true).jets,.5)
  assert.equal(audibleThrust(t),100000)
  t.systems.switches.rcs = false
  assert.deepEqual(audibleJets(t),[0,0,0])
  assert.equal(listen(t,true).jets,0)
  t.systems.switches.rcs = true
  t.actuators = {outlets:{jets:[0,0]}}
  assert.equal(listen(t,true).jets,0)
  t.actuators.outlets.jets[0] = .5
  t.craft.state.fuel_kg = t.pose.rcs_kg = 0
  assert.equal(audibleThrust(t),0)
  assert.equal(listen(t,true).jets,0)
  assert.deepEqual(t.pose.jets,[.5,0,0])
})
