// Films real flights of the sandbox under staged weather, frame by frame, so a
// slow machine still gives a smooth clip.
//   node scripts/films.mjs scripts/views/films.json GROUP
// The weather is changed where the flight worker reports it. Plants, sea, dust,
// snow, light and sky then react by themselves, just as to the simulated
// weather. Only the push of the staged wind on the ship is missing.
// A group names the flight, where it starts, and its films. `eye` and `at` are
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
async function crew(flight) {
  const { siteFor, worldFor } = await import('/src/sandbox/simulation/worlds.ts')
  const engine = await import('/src/pkg/gravity.js')
  await engine.default()
  const world = JSON.stringify(worldFor({ mission: flight, ...siteFor(flight) }))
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

/** Runs in the page: values that are no number or below zero in the light. */
function probe() {
  const L = window.__light, gl = document.querySelector('#space').getContext('webgl2')
  const buf = new Uint16Array(4e6 * 4), out = []
  let n = 0, notes = 0
  const real = (h) => { const e = (h >> 10) & 31, f = h & 1023, s = h >> 15 ? -1 : 1; return e === 31 ? (f ? 'nan' : s < 0 ? '-inf' : 'inf') : +(s * (e ? 2 ** (e - 15) * (1 + f / 1024) : (2 ** -14 * f) / 1024)).toPrecision(4) }
  const peek = (target, k, x, y, bytes) => {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, target._framebuffer); gl.readBuffer(gl.COLOR_ATTACHMENT0 + k)
    if (bytes) { const b = new Uint8Array(4); gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); return [...b] }
    const b = new Uint16Array(4); gl.readPixels(x, y, 1, 1, gl.RGBA, gl.HALF_FLOAT, b); return [...b].map(real)
  }
  __scene.onAfterRenderObservable.add(() => {
    n++
    const T = L.targets.paths, W = T.width, H = T.height
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T._framebuffer); gl.readBuffer(gl.COLOR_ATTACHMENT0 + 2); gl.readPixels(0, 0, W, H, gl.RGBA, gl.HALF_FLOAT, buf)
    for (let i = 0, told = 0; i < W * H && told < 4 && notes < 40; i++) {
      const g = real(buf[i * 4])
      if (!(g > 50)) continue
      told++; notes++
      const x = i % W, y = Math.floor(i / W), G = peek(T, 2, x, y), M = peek(T, 1, x, y), B = peek(T, 0, x, y)
      const say = { x, y, guide: G, mirror: M, bounce: B }
      if (G[0] >= 100) {
        const web = L.web, tri = (G[0] - 100) * 2000 + G[1], solid = G[3] * 2000 + M[0], at = (k) => [...web.data.subarray(k * 4, k * 4 + 4)]
        say.tri = tri; say.solid = solid
        say.rows = [0, 1, 2].map((k) => at(tri + k)); say.info = at(solid + 3); say.matrix = [0, 1, 2].map((k) => at(solid + k))
        say.mover = [...web.movers].find((p) => p.shape === say.info[1])?.mesh?.name
        say.root = web.shapes[say.info[1]]?.root; say.size = web.shapes[say.info[1]]?.triangles.length
        say.shapes = web.shapes.length
      }
      console.log('probe note ' + n + ' ' + JSON.stringify(say))
    }
    const t = L.targets, was = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), line = {}
    let spot
    for (const [name, target, count] of [['traced', t.paths, 3], ['past0', t.past[0], 3], ['past1', t.past[1], 3], ['wave0', t.wave[0], 2], ['wave1', t.wave[1], 2], ['lit', t.lit, 1]]) {
      const w = target.width, h = target.height
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, target._framebuffer)
      for (let k = 0; k < count; k++) {
        gl.readBuffer(gl.COLOR_ATTACHMENT0 + k)
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.HALF_FLOAT, buf)
        let bad = 0, low = 0, x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0, first
        for (let i = 0; i < w * h * 4; i++) {
          const v = buf[i], wrong = (v & 0x7c00) === 0x7c00
          if (!wrong) { if (k < 2 && (i & 3) < 3 && v > 0x8000) low++; continue }
          bad++
          const x = (i >> 2) % w, y = Math.floor((i >> 2) / w)
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); first ??= [x, y, i & 3, real(v)]
        }
        if (low) line[name + k + ' below 0'] = low
        if (bad) { line[name + k] = { bad, box: [x0, y0, x1, y1], first }; if (name !== 'lit') spot ??= first }
      }
    }
    if (spot && out.length < 60) {
      const [x, y] = spot, m = t.main
      line.at = { spot, traced: [0, 1, 2].map((k) => peek(t.paths, k, x, y)), past0: [0, 1, 2].map((k) => peek(t.past[0], k, x, y)), past1: [0, 1, 2].map((k) => peek(t.past[1], k, x, y)) }
      line.drawn = [1, 2, 3].map((k) => [[0, 0], [1, 1], [1, 0], [0, 1]].map(([a, b]) => peek(m, k, Math.min(m.width - 1, x * 2 + a), Math.min(m.height - 1, y * 2 + b), true).join(' ')))
    }
    if (Object.keys(line).length && out.length < 60) { out.push([n, line]); console.log('probe ' + JSON.stringify([n, t.w, t.h, gl.getError(), line])) }
    else if (n % 100 === 0) console.log('probe ' + n + ' error ' + gl.getError())
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, was)
  })
}

let browser
let failed = 0
try {
  await server.listen()
  browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER ?? 'chrome', args: ['--mute-audio'] })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
  page.setDefaultTimeout(240000)
  page.on('pageerror', (e) => (failed++, console.error('page: ' + e.message.slice(0, 800))))
  page.on('console', (m) => {
    if (m.text().startsWith('probe ')) console.log(m.text())
    const refused = /GL_INVALID|INVALID_OPERATION/.test(m.text())
    if (refused) failed++
    if (refused || m.type() === 'error') console.error('console: ' + m.text().slice(0, 800))
  })
  await page.addInitScript(clock)
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/sandbox.html?flight=${group.flight}`)
  await page.waitForSelector('#space[data-state=ready]')
  await page
    .waitForFunction(() => !(document.querySelector('[data-scenery]')?.dataset.scenery ?? 'whole').replace('whole', ''), null, { timeout: 120000 })
    .catch(() => console.log('did not finish its scenery'))
  await page.waitForFunction(() => !window.__light || __light.mapped, null, { timeout: 30000 }).catch(() => console.log('no light map'))
  await page.evaluate(crew, group.flight)
  await page.evaluate(probe)
  await page.keyboard.press('h')
  await page.evaluate(() => __hold())
  await page.keyboard.press('p')
  for (const film of group.films) {
    const out = `artifacts/films/${only}-${film.name}`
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
        const s = await page.evaluate(() => {
          const { weather: w, airborne: a } = __light.frame
          const r = (x) => +(+x).toFixed(2)
          return JSON.stringify({ height: r(__fly.h), fall: r(__fly.v), mode: __fly.mode, clock: r(__fly.t), rain: r(w.rain), snow: r(w.snowfall), wet: r(w.wet), depth: r(w.snowDepth), hull: [r(w.shipSnow), r(w.shipWet)], wind: w.wind.map(r), air: [r(a.rain), r(a.snow), r(a.drift), r(a.amount)] })
        })
        console.log(film.name, t.toFixed(1), s)
      }
    }
    console.log(film.name, count, 'frames in', ((Date.now() - began) / 1000).toFixed(0), 's')
  }
} finally {
  await browser?.close()
  await server.close()
}
if (failed) process.exitCode = 1
