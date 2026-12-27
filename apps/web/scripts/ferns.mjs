// Not for main: a copy of films.mjs that can change the shader of the plants.
// Films real flights of the sandbox under staged weather, frame by frame, so a
// slow machine still gives a smooth clip.
//   node scripts/films.mjs scripts/views/films.json GROUP
// The weather is changed where the flight worker reports it. Plants, sea, dust,
// snow, light and sky then react by themselves, just as to the simulated
// weather. Only the push of the staged wind on the ship is missing.
// A group names the flight, as in the address of the sandbox (`forest&globe=0` is
// the old small world), where it starts, and its films. `eye` and `at` are
// metres in the axes of the site, the land (heights above the ground) or the
// ship. `stage` holds values over the seconds in `times`. `hover` is the height
// to hold, as [second, height] steps. A height below zero lands.
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const [file, only] = process.argv.slice(2)
const group = JSON.parse(readFileSync(resolve(file), 'utf8'))[only]
if (!group) throw Error('usage: films.mjs FILE GROUP')
process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const rate = 24

/** Added to the flight worker: replaces the reported weather by the staged one. */
const staging = `
{
  const tell = self.postMessage.bind(self)
  let stage
  new BroadcastChannel('stage').onmessage = (e) => (stage = e.data)
  self.postMessage = (m) => {
    const air = m.tick?.air
    if (stage && m.kind === 'tick' && air?.environment) {
      const tick = { ...m.tick, air: { ...air, environment: { ...air.environment, ...stage.env } } }
      if (stage.ground) tick.ground = { ...tick.ground, ...stage.ground }
      if (stage.coat && tick.skin?.frost) tick.skin = { ...tick.skin, frost: tick.skin.frost.map((c) => ({ ...c, ...stage.coat })) }
      m = { ...m, tick }
    }
    tell(m)
  }
}`

const server = await createServer({
  server: { host: '127.0.0.1', port: 0, hmr: false },
  logLevel: 'error',
  plugins: [
    {
      name: 'film-start',
      enforce: 'pre',
      transform(code, id) {
        const head = /export function approachFor\([^)]*\)\s*\{/
        if (!group.start || !/simulation\/worlds\.ts/.test(id)) return
        if (!head.test(code)) throw Error('The start of the flight found no place')
        return code.replace(head, (found) => found + `return ${JSON.stringify(group.start)} as never;`)
      },
    },
    {
      // Changes to the shader of the plants, for one test.
      name: 'twist', enforce: 'pre',
      transform(code, id) {
        const twists = JSON.parse(process.env.TWIST ?? '[]')
        if (!twists.some(([file]) => id.includes(file))) return
        for (const [file, a, b] of twists) {
          if (!id.includes(file)) continue
          if (code.split(a).length !== 2) throw Error('Not found once: ' + a)
          code = code.replace(a, () => b)
        }
        return code
      },
    },
    { name: 'film-weather', enforce: 'post', transform: (code, id) => (/flight\.worker\.ts/.test(id) ? code + staging : undefined) },
  ],
})

/** Runs in the page before all else: a clock that can be held and stepped, and
 * a count of the steps that the flight worker still owes. */
function clock() {
  const real = performance.now.bind(performance),
    ask = window.requestAnimationFrame.bind(window),
    drop = window.cancelAnimationFrame.bind(window)
  let held = false,
    now = 0,
    id = 1e6,
    queue = new Map()
  performance.now = () => (held ? now : real())
  window.requestAnimationFrame = (f) => (held ? (queue.set(++id, f), id) : ask((t) => (held ? queue.set(++id, f) : f(t))))
  window.cancelAnimationFrame = (n) => (queue.delete(n) ? undefined : drop(n))
  let owed = 0
  const Plain = window.Worker
  window.Worker = class extends Plain {
    constructor(url, options) {
      super(url, options)
      if (!/flight\.worker/.test(String(url))) return
      const post = this.postMessage.bind(this)
      this.postMessage = (...m) => (owed++, post(...m))
      this.addEventListener('message', () => owed--)
    }
  }
  // A canvas whose graphics card gave up stays black without any other error.
  window.addEventListener('webglcontextlost', () => (window.__dark = true), true)
  window.__hold = () => {
    now = real()
    held = true
  }
  window.__step = async (ms, shoot) => {
    now += ms
    const due = [...queue.values()]
    queue = new Map()
    for (const f of due) f(now)
    // The picture has to be taken before the browser clears the canvas.
    const taken = shoot && new Promise((done) => document.querySelector('#space').toBlob(done, 'image/jpeg', 0.92))
    for (let i = 0; owed > 0 && i < 4000; i++) await new Promise((done) => setTimeout(done, 1))
    await new Promise((done) => setTimeout(done))
    if (!taken) return
    const bytes = new Uint8Array(await (await taken).arrayBuffer())
    let text = ''
    for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768))
    return btoa(text)
  }
}

/** Runs in the page: cameras, exact ground heights, and a pilot that holds a height. */
async function crew() {
  const { worldFor } = await import('/src/sandbox/simulation/worlds.ts')
  const { launchParameters } = await import('/src/sandbox/simulation/launch.ts')
  const engine = await import('/src/pkg/gravity.js')
  await engine.default()
  const world = JSON.stringify(worldFor(launchParameters(location.search).setup))
  const ground = (x, z) => {
    const [tx, tz] = [Math.floor(x / 512), Math.floor(z / 512)]
    const bytes = engine.ground_tile(world, 0, tx, tz)
    const h = new Float32Array(bytes.slice(12, 12 + 4 * 65 * 65).buffer)
    return h[Math.round(z / 8 - tz * 64) * 65 + Math.round(x / 8 - tx * 64)]
  }
  const place = (view, p) => {
    if (view.on === 'ship') return p
    const node = view.on === 'land' ? __scene.transformNodes.find((n) => n.name.startsWith('Basin • ')) : __light.frame.site
    if (!node) return p
    const m = node.computeWorldMatrix(true).m
    return [0, 1, 2].map((i) => p[0] * m[i] + p[1] * m[4 + i] + p[2] * m[8 + i] + m[12 + i])
  }
  let view
  Object.defineProperty(window, '__lens', { configurable: true, get: () => view && { fov: view.fov, eye: place(view, view.eye), at: place(view, view.at) } })
  window.__film = (v) => {
    const over = (p) => (v.on === 'land' ? [p[0], p[1] + ground(p[0], p[2]), p[2]] : p)
    view = { ...v, eye: over(v.eye), at: over(v.at) }
    __light.cut()
  }
  const channel = new BroadcastChannel('stage')
  const run = [0, 0, 0]
  let last = 0
  window.__stage = (stage, t) => {
    const i = Math.max(0, stage.times.findLastIndex((s) => s <= t)),
      j = Math.min(i + 1, stage.times.length - 1)
    const share = j > i ? (t - stage.times[i]) / (stage.times[j] - stage.times[i]) : 0
    const blend = (a, b) => (Array.isArray(a) ? a.map((x, k) => blend(x, b[k])) : a + (b - a) * share)
    const read = (part) => part && Object.fromEntries(Object.entries(part).map(([k, v]) => [k, Array.isArray(v) && v.length === stage.times.length ? blend(v[i], v[j]) : v]))
    const env = read(stage.env)
    if (env.wind_m_s) {
      env.steady_m_s ??= env.wind_m_s
      env.ground_wind_m_s ??= [env.wind_m_s[0], env.wind_m_s[2]]
      for (const k of [0, 1, 2]) run[k] += env.wind_m_s[k] * Math.max(0, t - last)
      env.transport_m = [...run]
    }
    last = t
    channel.postMessage({ env, ground: read(stage.ground), coat: read(stage.coat) })
  }
  const down = new Set()
  const key = (code, on) => {
    if (down.has(code) === on) return
    on ? down.add(code) : down.delete(code)
    window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true }))
  }
  const tap = (code) => (key(code, true), key(code, false))
  // The hover computer carries the ship. The pilot only asks it to climb or sink.
  const f = (window.__fly = { v: 0, goal: 50, drive: 0 })
  let h0, t0, geared
  __scene.onBeforeRenderObservable.add(() => {
    const e = document.querySelector('[data-clearance]')?.dataset,
      c = document.querySelector('[data-clock]')?.dataset
    if (!e || !c) return
    const h = +e.clearance,
      t = +c.clock,
      now = +e.throttle
    if (!(t > t0)) {
      if (t0 === undefined) [t0, h0] = [t, h]
      return
    }
    f.v = (h - h0) / (t - t0)
    ;[h0, t0, f.h, f.t, f.mode] = [h, t, h, t, c.flight]
    if (!geared && f.goal < 20 && +c.gear < 0.5) (geared = true), tap('KeyG')
    // Where it would come to rest if the key were let go now.
    const rest = h + (f.v * Math.abs(f.v)) / 5,
      off = f.goal - rest
    key('KeyI', off > 1.5)
    key('KeyK', off < -1.5)
    key('ShiftLeft', now < f.drive - 2)
    key('ControlLeft', now > f.drive + 2)
    key('Space', f.drive > 0)
  })
}

const lost = 'The browser lost its graphics context'
let browser
let failed = 0
/** One flight in a new browser, with all the films of the group. */
async function fly() {
  failed = 0
  browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER ?? 'chrome', args: ['--mute-audio'] })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
  page.setDefaultTimeout(240000)
  page.on('pageerror', (e) => (failed++, console.error('page: ' + e.message.slice(0, 800))))
  page.on('console', (m) => {
    const refused = /GL_INVALID|INVALID_OPERATION/.test(m.text())
    if (refused) failed++
    if (refused || m.type() === 'error') console.error('console: ' + m.text().slice(0, 800))
  })
  await page.addInitScript(clock)
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/sandbox.html?flight=${group.flight}`)
  await page.waitForFunction(() => window.__dark || document.querySelector('#space[data-state=ready]'))
  await page
    .waitForFunction(() => window.__dark || !(document.querySelector('[data-scenery]')?.dataset.scenery ?? 'whole').replace('whole', ''), null, { timeout: 120000 })
    .catch(() => console.log('did not finish its scenery'))
  await page.waitForFunction(() => !window.__light || __light.mapped, null, { timeout: 30000 }).catch(() => console.log('no light map'))
  if (await page.evaluate(() => window.__dark)) throw Error(lost)
  await page.evaluate(crew)
  await page.keyboard.press('h')
  await page.evaluate(() => __hold())
  await page.keyboard.press('p')
  for (const film of group.films) {
    const out = `artifacts/ferns/${process.env.NAME}`
    mkdirSync(out, { recursive: true })
    const hover = film.hover ?? [[0, 60]]
    await page.evaluate((v) => __film(v), film)
    const began = Date.now(),
      settle = film.settle ?? 48,
      count = Math.round(film.seconds * rate)
    for (let i = -settle; i < count; i++) {
      const t = i / rate
      const picture = await page.evaluate(
        ([stage, t, goal, drive, ms, shoot]) => {
          __stage(stage, Math.max(0, t))
          Object.assign(__fly, { goal, drive })
          return __step(ms, shoot)
        },
        [film.stage, t, hover.findLast(([s]) => s <= Math.max(0, t))[1], film.drive ?? 0, 1000 / rate, i >= 0],
      )
      if (i >= 0) writeFileSync(`${out}/${String(i).padStart(4, '0')}.jpg`, Buffer.from(picture, 'base64'))
      if (i % 48 === 0) {
        // Without a flight or a picture the rest of the film would be black too.
        const dark = await page.evaluate((lost) => (window.__dark ? lost : __fly.h === undefined ? 'The flight never reported a height' : ''), lost)
        if (dark && i >= 48) throw Error(`${film.name} at ${t.toFixed(1)} s: ${dark}`)
        const s = await page.evaluate(() => {
          const { weather: w, airborne: a } = __light.frame
          const r = (x) => +(+x).toFixed(2)
          return JSON.stringify({ height: r(__fly.h), fall: r(__fly.v), mode: __fly.mode, clock: r(__fly.t), rain: r(w.rain), snow: r(w.snowfall), wet: r(w.wet), depth: r(w.snowDepth), hull: [r(w.shipSnow), r(w.shipWet)], wind: w.wind.map(r), air: [r(a.rain), r(a.snow), r(a.drift), r(a.amount)] })
        })
        console.log(film.name, t.toFixed(1), s)
      }
    }
    if (await page.evaluate(() => window.__dark)) throw Error(lost)
    console.log(film.name, count, 'frames in', ((Date.now() - began) / 1000).toFixed(0), 's')
  }
}
try {
  await server.listen()
  // Graphics cards of hosted computers give up now and then. That says nothing
  // about the film, so it starts again.
  for (let left = 4; ; left--) {
    try {
      await fly()
      break
    } catch (e) {
      if (!left || !e.message.includes(lost)) throw e
      console.log(e.message + '. Starting again, ' + left + ' left')
      await browser?.close()
    }
  }
} finally {
  await browser?.close()
  await server.close()
}
if (failed) process.exitCode = 1
