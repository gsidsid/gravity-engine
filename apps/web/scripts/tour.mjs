// far-motion.mjs: tour.mjs, and after each picture 24 frames of a camera that moves 0.5 m a frame. With --turns N it
// waits at the first view and times 1.5 s whenever the file OUT/turn holds its --name, so two trees can take turns.
// Take the same set of views in any version of the sandbox, to compare looks.
//
//   node scripts/tour.mjs OUT [--views biomes.json] [--tree FOLDER] [--only name,name] [--query light=classic] [--port 5410]
//
// The views are in tour.json, and those of every biome in biomes.json. `land` is
// a kind of land and which of its places to use, as in "Swamp 2". The places are in
// places.json, which `node scripts/places.mjs` finds again when the globe changes.
// `world` is added to the address of the page. `sea` is the height of the sea in the axes of the
// ground: such a view turns to the lowest land and stays above the water. `on` names the axes of eye and at: the port (site), the
// ground (land) or the ship, always level. With `above`, heights are metres over the
// drawn ground. Needs apps/web/src/pkg in the tree. The times are only useful on a
// quiet machine. Versions older than the camera hook get it while they are served.
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { loadavg } from 'node:os'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    tree: { type: 'string', default: '../..' },
    views: { type: 'string', default: 'tour.json' },
    only: { type: 'string' },
    query: { type: 'string', default: '' },
    port: { type: 'string', default: '5410' },
    turns: { type: 'string', default: '0' },
    name: { type: 'string', default: '' },
    size: { type: 'string', default: '1600x900' },
  },
})
const out = resolve(positionals[0] ?? 'artifacts/tour')
mkdirSync(out, { recursive: true })
const wanted = o.only?.split(',')
const views = JSON.parse(readFileSync(new URL(o.views, import.meta.url))).filter(
  (v) => !wanted || wanted.some((w) => v.name.startsWith(w)),
)
const lands = views.some((v) => v.land) && JSON.parse(readFileSync(new URL('places.json', import.meta.url)))
for (const v of views) {
  if (!v.land) continue
  const [kind, nth] = v.land.split(' ')
  const at = lands[kind]?.[nth - 1]
  if (!at) throw Error(`${v.name}: the globe has no place ${v.land}`)
  v.world = `at=${at},300`
}
const [width, height] = o.size.split('x').map(Number)
const say = (...words) => {
  console.log(...words)
  appendFileSync(out + '/tour.log', words.join(' ') + '\n')
}

const root = resolve(o.tree, 'apps/web')
process.chdir(root)
const server = await createServer({
  root,
  configFile: root + '/vite.config.ts',
  cacheDir: 'node_modules/.vite-tour-' + o.port,
  logLevel: 'error',
  server: { port: Number(o.port), strictPort: true, hmr: false, watch: null, fs: { strict: false } },
})
await server.listen()
const browser = await chromium.launch({
  channel: process.env.GRAVITY_BROWSER ?? 'chrome',
  args: ['--mute-audio'],
})

/** Lets old versions take a fixed camera and rain, and every version another sun. */
async function hooks(route) {
  const response = await route.fetch()
  let body = await response.text()
  const swap = (from, to, what) => {
    if (!from.test(body)) say('The hook for', what, 'found no place')
    body = body.replace(from, to)
  }
  if (!body.includes('__sun')) swap(
    /from\(morning\[world\.theme\]\)\.normalize\(\)/,
    '(window.__sun ? from(window.__sun) : from(morning[world.theme])).normalize()',
    'the sun',
  )
  if (!body.includes('__scene'))
    swap(
      /const scene\s*=\s*new Scene\(engine\)/,
      (line) => `${line}; window.__scene = scene`,
      'the scene',
    )
  if (!body.includes('__lens'))
    swap(
      /const lens\s*=\s*dolly\([^\n]*\n/,
      (line) => `${line}
      { const fixed = window.__lens
        if (fixed) {
          const eye = from(fixed.eye), nose = from(fixed.at).subtract(eye).normalize(), right = V.Cross(nose, V.Up()).normalize()
          lens.view = { nose, roof: V.Cross(right, nose), eye }; lens.fov = fixed.fov ?? 0.8
        }
        const w = window.__weather, e = air?.environment
        if (w && e) Object.assign(e, { precipitation: Math.min(1, (w.rain ?? 0) / 22 + (w.snowfall ?? 0) / 7), cloud: 0.9, wind_m_s: w.wind ?? e.wind_m_s }) }
`,
      'the camera',
    )
  // The ground is placed after the camera and moves with the ship, so the
  // camera takes its place again once the ground has moved. The offset that
  // keeps a ship above the middle of the picture would lower it by metres.
  swap(
    /\bscene\.render\(\)/,
    '(window.__lens && camera.seat && (camera.seat.eye.copyFrom(from(window.__lens.eye)), camera.targetScreenOffset.set(0, 0), camera.getViewMatrix(true)), scene.render())',
    'the late camera',
  )
  await route.fulfill({ response, body })
}

/** Runs in the page: the camera follows the axes of its view on every frame. */
function install() {
  const at = (view, p, up) => {
    const scene = window.__scene
    const node =
      view.on === 'site'
        ? (window.__light?.frame.site ?? scene.meshes.find((m) => /• launch facilities/.test(m.name)))
        : view.on === 'land'
          ? scene.transformNodes.find((n) => n.name.startsWith('Basin • '))
          : undefined
    if (!node) return p
    const m = node.computeWorldMatrix(true).m
    const [x, y, z] = [p[0], p[1] + up, p[2]]
    const place = [0, 1, 2].map((i) => x * m[i] + y * m[4 + i] + z * m[8 + i] + m[12 + i])
    // Ground far from the ship is drawn lower, as in land/curve.ts.
    if (view.above && window.__land) place[1] -= (place[0] ** 2 + place[2] ** 2) / (2 * (window.__radius ?? 6_371_000))
    return place
  }
  let view
  Object.defineProperty(window, '__lens', {
    configurable: true,
    get: () =>
      view?.eye && {
        eye: at(view, view.eye, view.lift?.[0] ?? 0),
        at: at(view, view.at, view.lift?.[1] ?? 0),
        fov: view.fov,
      },
    set: (v) => (view = v),
  })
  let first
  window.__move = (x, z) => {
    if (!x && !z) first = view
    view = { ...first, eye: [first.eye[0] + x, first.eye[1], first.eye[2] + z], at: [first.at[0] + x, first.at[1], first.at[2] + z] }
  }
  /** Height of the drawn ground in its own axes, from the finest mesh that covers the point. */
  window.__height = (x, z) => {
    if (window.__land) return window.__land(x, z)
    let best
    for (const mesh of window.__scene.meshes) {
      if (!/^(Mountain|Contact) ecology$/.test(mesh.material?.name ?? '') || !mesh.isEnabled()) continue
      const p = mesh.getVerticesData('position'),
        idx = mesh.getIndices()
      if (!p || !idx) continue
      const { x: ox, y: oy, z: oz } = mesh.position
      for (let i = 0; i < idx.length; i += 3) {
        const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3]
        const [ax, az, bx, bz, cx, cz] = [
          p[a] + ox,
          p[a + 2] + oz,
          p[b] + ox,
          p[b + 2] + oz,
          p[c] + ox,
          p[c + 2] + oz,
        ]
        const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz)
        if (!d) continue
        const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d
        const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d
        if (u < 0 || v < 0 || u + v > 1) continue
        const size = Math.abs(d),
          y = u * p[a + 1] + v * p[b + 1] + (1 - u - v) * p[c + 1] + oy
        if (!best || size < best.size) best = { size, y }
      }
    }
    return best?.y ?? 0
  }
}

/** Runs in the page: exact heights from the engine, where it can make ground tiles. */
async function survey() {
  const engine = await import('/src/pkg/gravity.js')
  if (!engine.ground_tile) return
  await engine.default()
  const { worldFor } = await import('/src/sandbox/simulation/worlds.ts')
  const { launchParameters } = await import('/src/sandbox/simulation/launch.ts')
  const world = worldFor(launchParameters(location.search).setup)
  if (!world || world.theme === 'ocean') return
  const key = JSON.stringify(world)
  window.__radius = (await import('/src/sandbox/simulation/body.ts').catch(() => {}))?.bodyOf(world).radius_m
  window.__land = (x, z) => {
    const [tx, tz] = [Math.floor(x / 512), Math.floor(z / 512)]
    const bytes = engine.ground_tile(key, 0, tx, tz)
    const h = new Float32Array(bytes.slice(12, 12 + 4 * 65 * 65).buffer)
    const [u, v] = [x / 8 - tx * 64, z / 8 - tz * 64]
    const [i, j] = [Math.min(63, Math.floor(u)), Math.min(63, Math.floor(v))]
    const at = (a, b) => h[b * 65 + a]
    // The two triangles that are drawn.
    const [a, b] = [u - i, v - j]
    return a + b <= 1
      ? at(i, j) * (1 - a - b) + at(i + 1, j) * a + at(i, j + 1) * b
      : at(i + 1, j + 1) * (a + b - 1) + at(i + 1, j) * (1 - b) + at(i, j + 1) * (1 - a)
  }
}

/** Runs in the page: a ship in a set condition. `parts` holds [damage, soot, side, bend,
 * number of the piece it left with] by the place of the part in `partsOf`, 0 to 1. `rest` is the same for all others. */
function stage() {
  window.staged = ({ rest = [0, 0], parts = {}, marks = [] }) => ({
    hardware: {
      parts: Array.from({ length: 17 }, (_, i) => {
        const [damage, soot, from = [0, -1, 0], bend, away] = parts[i] ?? rest
        return { damage, soot, from, bend, away }
      }),
      marks: marks.map(([x, y, z, size_m]) => ({ part: 0, at_m: [x, y, z], way: [0, 1, 0], size_m })),
    },
  })
}

/** Runs in the page: fly down to a height and stay there on a steady burn. */
function hover(goal) {
  const held = new Set()
  const key = (code, on) => {
    if (held.has(code) === on) return
    on ? held.add(code) : held.delete(code)
    window.dispatchEvent(
      new KeyboardEvent(on ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true }),
    )
  }
  const f = (window.__fly = { v: 0, near: false, base: 60, calm: 0, key })
  let h0, t0
  window.__scene.onBeforeRenderObservable.add(() => {
    if (f.off) return
    const e = document.querySelector('[data-clearance]')?.dataset
    const c = document.querySelector('[data-clock]')?.dataset
    if (!e || !c) return
    const h = +e.clearance,
      t = +c.clock,
      now = +e.throttle
    if (!(t > t0)) {
      if (t0 === undefined) [t0, h0] = [t, h]
      return
    }
    f.v += ((h - h0) / (t - t0) - f.v) * 0.7
    ;[h0, t0, f.h] = [h, t, h]
    if (!f.near && h < goal + 5 && Math.abs(f.v) < 3) f.near = true
    if (!f.near) {
      key('ShiftLeft', now < 99)
      const fall = Math.max(-Math.sqrt(2.6 * Math.max(0, h - goal)), -12) + Math.max(0, goal - h) * 0.5
      key('Space', f.v < fall)
      return
    }
    const lift = Math.max(-2, Math.min(2, (goal - h) * 0.35)) - f.v
    f.base += Math.max(-0.4, Math.min(0.4, lift * 0.15))
    const want = Math.max(25, Math.min(100, f.base + lift * 9))
    key('Space', f.v < 1.5)
    key('ShiftLeft', want > now + 1.5)
    key('ControlLeft', want < now - 1.5)
    f.calm = Math.abs(h - goal) < 5 && Math.abs(f.v) < 2 ? f.calm + 1 : 0
  })
}

/** Runs in the page: median and best time of a frame, with the graphics card drained. */
async function pace() {
  const gl = document.querySelector('#space').getContext('webgl2')
  const pixel = new Uint8Array(4),
    times = [],
    start = performance.now()
  let last = start
  await new Promise((done) => {
    const f = () => {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null)
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
      const now = performance.now()
      times.push(now - last)
      last = now
      now - start > 1500 && times.length > 4 ? done() : requestAnimationFrame(f)
    }
    requestAnimationFrame(f)
  })
  times.sort((a, b) => a - b)
  return [times[times.length >> 1], times[0]]
}

let failed = 0
const address = (v) => v.flight + (v.world ? '&' + v.world : '')
for (const flight of new Set(views.map(address))) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
  await page.addInitScript(() => {
    for (const kind of ['webglcontextlost', 'webglcontextrestored'])
      addEventListener(kind, () => console.error(`${kind} after ${(performance.now() / 1000).toFixed(1)} s`), true)
  })
  const seen = new Set()
  page.on('pageerror', (e) => (failed++, say(flight, 'PAGE ERROR', e.message.slice(0, 600))))
  page.on('console', (m) => {
    const text = m.text().slice(0, 900)
    if (m.type() !== 'error' && !/ERROR:|Unable to compile/.test(text)) return
    if (seen.has(text.slice(0, 120)) || seen.size > 8) return
    seen.add(text.slice(0, 120))
    failed++
    say(flight, 'ERROR', text)
  })
  try {
    await page.route('**/sandbox/view/scene.ts*', hooks)
    const start = Date.now()
    await page.goto(`http://127.0.0.1:${o.port}/sandbox.html?flight=${flight}&${o.query}`, { timeout: 180000 })
    await page.waitForSelector('#space[data-state=ready]', { timeout: 240000 })
    // Newer versions open before everything is drawn and say when they are done.
    await page
      .waitForFunction(() => !(document.querySelector('[data-scenery]')?.dataset.scenery ?? 'whole').replace('whole', ''), null, { timeout: 240000 })
      .catch(() => say(flight, 'did not finish its scenery'))
    say(flight, 'ready after', ((Date.now() - start) / 1000).toFixed(1), 's')
    await page.evaluate(install)
    await page.evaluate(stage)
    await page.evaluate(survey)
    await page.keyboard.press('h')
    await page
      .waitForFunction(() => !window.__light || window.__light.mapped, null, { timeout: 30000 })
      .catch(() => say(flight, 'has no light map'))
    for (const v of views.filter((v) => address(v) === flight)) {
      for (const [what, arg] of v.steps ?? []) {
        if (what === 'key') await page.keyboard.press(arg)
        else if (what === 'wait') await page.waitForTimeout(arg)
        else if (what === 'wounds') await page.evaluate((w) => (window.__wounds = w && staged(w)), arg)
        else if (what === 'fall')
          // Nobody steers. The clock of a flight stands still once it has ended.
          await page
            .waitForFunction(
              () => {
                const now = document.querySelector('[data-clock]')?.dataset.clock
                const f = (window.__fall ??= { still: 0 })
                f.still = now === f.last ? f.still + 1 : 0
                f.last = now
                return f.still > 20
              },
              null,
              { timeout: 120000, polling: 100 },
            )
            .catch(() => say(v.name, 'did not come down'))
        else if (what === 'hover') {
          await page.evaluate(hover, arg)
          await page
            .waitForFunction(() => window.__fly.calm > 12, null, { timeout: 60000, polling: 50 })
            .catch(() => say(v.name, 'did not reach its hover'))
        } else if (what === 'climb')
          await page.evaluate(() => {
            const f = window.__fly
            f.off = true
            for (const code of ['ControlLeft', 'ShiftLeft', 'Space']) f.key(code, false)
            f.key('KeyZ', true)
            f.key('KeyZ', false)
            f.key('Space', true)
          })
      }
      const aim = () =>
        page.evaluate((v) => {
          const y = (p) => (v.above ? Math.max(v.sea ?? -Infinity, window.__height(p[0], p[2])) : 0)
          if (v.sea && window.__land) {
            const far = Math.hypot(v.at[0] - v.eye[0], v.at[2] - v.eye[2])
            const ways = Array.from({ length: 24 }, (_, k) => [Math.cos((k * Math.PI) / 12), Math.sin((k * Math.PI) / 12)])
            const low = ([x, z]) => [150, 300, 600].reduce((sum, d) => sum + window.__land(v.eye[0] + d * x, v.eye[2] + d * z), 0)
            const [x, z] = ways.reduce((a, b) => (low(b) < low(a) ? b : a))
            v = { ...v, at: [v.eye[0] + far * x, v.at[1], v.eye[2] + far * z] }
          }
          window.__sun = v.sun
          window.__weather = v.weather
          window.__lens = v.eye && { ...v, lift: [y(v.eye), y(v.at)] }
          window.__light?.cut()
          window.__calm = 0
        }, v)
      await aim()
      await page.waitForTimeout((v.wait ?? 2) * 1000)
      // Finer ground arrives after the camera, so its height is read once more.
      // Loose stones and grass come last.
      // The light builds up over many frames, so no picture is taken before.
      await page
        .waitForFunction(
          () => {
            const t = window.__tiles?.(),
              r = window.__stones?.(),
              l = window.__lawn?.stats
            const busy = t?.stale || t?.waiting || t?.wanted || r?.waiting || r?.wanted || (l && !l.whole)
            window.__calm = busy ? 0 : (window.__calm ?? 0) + 1
            return window.__calm > 3
          },
          null,
          { timeout: 60000, polling: 400 },
        )
        .catch(() => say(v.name, 'still waits for ground, stones or grass'))
      if (v.above) await aim()
      await page.waitForTimeout(2000)
      const fault = await page.evaluate(() => document.body.innerText.match(/\w*Error: .*/)?.[0])
      if (fault) throw Error(fault)
      const [median, best] = await page.evaluate(pace)
      await page.screenshot({ path: `${out}/${v.name}.jpg`, type: 'jpeg', quality: 90 })
      if (Number(o.turns)) {
        const turn = resolve(out, '../turn'), got = [], who = o.name, other = who === 'after' ? 'before' : 'after'
        const read = () => { try { return readFileSync(turn, 'utf8') } catch { return '' } }
        appendFileSync(resolve(out, '../here'), who + '\n')
        const both = () => { const h = readFileSync(resolve(out, '../here'), 'utf8'); return h.includes('after') && h.includes('before') }
        for (let i = 0; i < 1200 && !both(); i++) await page.waitForTimeout(500)
        if (who === 'after' && !read()) writeFileSync(turn, 'after')
        for (let n = 0; n < Number(o.turns); n++) {
          for (let i = 0; i < 600 && read() !== who; i++) await page.waitForTimeout(100)
          await page.bringToFront()
          got.push(await page.evaluate(pace))
          writeFileSync(turn, other)
        }
        say(v.name, 'turns', got.map(([m, b]) => `${m.toFixed(1)}/${b.toFixed(1)}`).join(' '))
        await page.waitForTimeout(4000)
        break
      }
      if (v.film) {
        const l = Math.hypot(v.at[0] - v.eye[0], v.at[2] - v.eye[2]), [dx, dz] = [(v.at[0] - v.eye[0]) / l, (v.at[2] - v.eye[2]) / l]
        for (let k = 0; k < 24; k++) {
          await page.evaluate(([x, z]) => {
            window.__move(x, z)
            return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))))
          }, [0.35 * k * (dx - dz), 0.35 * k * (dz + dx)])
          await page.screenshot({ path: `${out}/${v.name}-${String(k).padStart(2, '0')}.png` })
        }
      }
      say(
        v.name,
        `median ${median.toFixed(1)} ms, best ${best.toFixed(1)} ms, load ${loadavg()[0].toFixed(0)}`,
      )
    }
  } catch (e) {
    failed++
    say(flight, 'FAILED', e.message.slice(0, 500))
    await page.screenshot({ path: `${out}/failed-${flight.replace(/[^\w.-]/g, '_')}.jpg`, type: 'jpeg' }).catch(() => {})
  }
  await page.close()
}
await browser.close()
await server.close()
process.exitCode = failed ? 1 : 0
