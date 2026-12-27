// Take the same set of views in any version of the sandbox, to compare looks.
//
//   node scripts/tour.mjs OUT [--tree FOLDER] [--only name,name] [--query light=classic] [--port 5410]
//
// The views are in tour.json. `on` names the axes of eye and at: the port (site), the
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
    only: { type: 'string' },
    query: { type: 'string', default: '' },
    port: { type: 'string', default: '5410' },
    size: { type: 'string', default: '1600x900' },
  },
})
const out = resolve(positionals[0] ?? 'artifacts/tour')
mkdirSync(out, { recursive: true })
const wanted = o.only?.split(',')
const views = JSON.parse(readFileSync(new URL('./trees.json', import.meta.url))).filter(
  (v) => !wanted || wanted.some((w) => v.name.startsWith(w)),
)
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
  swap(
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
    if (view.above && window.__land) place[1] -= (place[0] ** 2 + place[2] ** 2) / (2 * 6_371_000)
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
async function survey(flight) {
  const engine = await import('/src/pkg/gravity.js')
  if (!engine.ground_tile) return
  await engine.default()
  const { worldFor } = await import('/src/sandbox/simulation/worlds.ts')
  const world = window.__world ?? worldFor({ mission: flight })
  window.__worldKey = JSON.stringify(world)
  if (!world || world.theme === 'ocean') return
  const key = JSON.stringify(world)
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

/** Runs in the page: graphics time of each kind of thing, drawn and left out in turns. */
async function cost(split) {
  const sc = window.__scene, sleep = (ms) => new Promise((d) => setTimeout(d, ms))
  const gl = document.querySelector('#space').getContext('webgl2'), x = gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const med = (a) => a.slice().sort((p, q) => p - q)[a.length >> 1]
  const root = sc.transformNodes.find((n) => n.name.startsWith('Basin • '))
  const under = (m) => { for (let p = m; p; p = p.parent) if (p === root) return true }
  const kind = (m) => {
    const name = m.name + '|' + (m.material?.name ?? '')
    if (/oose rock/.test(name)) return 'rocks'
    if (/\|(Lawn|Litter)/.test(name)) return 'grass'
    if (/^Woods|^Meadow plants/.test(name)) return 'plants'
    if (!under(m) || /^Ground |^Geological|^Contact/.test(name)) return
    return 'plants'
  }
  // Tiles that arrive or change while timing are sorted anew each time.
  const part = (m, whole) => {
    const name = m.name, k = kind(m)
    if (!k) return
    if (split && !whole) return (m.material?.name ?? name).replace(/^Lawn \d+/, 'Lawn')
    if (name.startsWith('Grown trees further off')) return 'near trees, 20 to 55 m'
    if (name.startsWith('Grown trees')) return 'near trees, to 20 m'
    if (/^Woods|^Canopy/.test(name)) return 'far trees'
    return k === 'plants' ? 'small plants' : k
  }
  const parts = [...new Set(sc.meshes.filter((m) => m.isEnabled() && m.isVisible && m.getTotalIndices()).map((m) => part(m)).filter(Boolean))].filter((p) => !Array.isArray(split) || split.includes(p))
  const groups = () => { const g = Object.fromEntries(parts.map((p) => [p, []])); for (const m of sc.meshes) { const k = part(m); if (g[k]) g[k].push(m) } return g }
  // Hidden for one frame only, so nothing that the game itself hides is ever shown.
  const px = new Uint8Array(4), drain = () => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) }
  // One way per frame in turns, so load from elsewhere falls on all alike. 'none' hides nothing and shows the error.
  const unions = { 'all grass': /^grass$/, 'ground cover': /^grass$|small plants/, trees: /trees/, 'near trees': /near trees/, 'near leaves': /near trees/, 'small only': /small plants/, 'all plants': /trees|small plants/ }
  const inUnion = (m, w) => unions[w].test(part(m, true) ?? '') && (w !== 'near leaves' || /leaves/.test(m.material?.name ?? ''))
  const ways = ['', 'none', ...(split ? parts : parts.filter((p) => p !== 'rocks' && p !== 'grass')), ...(split ? Object.keys(unions).filter((w) => sc.meshes.some((m) => inUnion(m, w))) : ['trees', 'all plants'])], W = ways.length, rounds = []
  let row = {}, n = 0, q, start, gone = [], way
  const queries = []
  await new Promise((done) => {
    const a = sc.onBeforeRenderObservable.add(() => {
      const k = Math.floor(n / W), i = n % W
      way = ways[((k % 2 ? W - 1 - i : i) + k) % W]
      gone = unions[way] ? sc.meshes.filter((m) => m.isVisible && inUnion(m, way)) : way && way !== 'none' ? Object.entries(groups()).filter(([g]) => g === way).flatMap(([, l]) => l).filter((m) => m.isVisible) : []
      for (const m of gone) m.isVisible = false
      drain(); start = performance.now()
      if (x && !gl.getQuery(x.TIME_ELAPSED_EXT, gl.CURRENT_QUERY)) { q = gl.createQuery(); gl.beginQuery(x.TIME_ELAPSED_EXT, q) }
    }, -1, true)
    const c = sc.onAfterRenderObservable.add(() => {
      if (q) { gl.endQuery(x.TIME_ELAPSED_EXT); queries.push([Math.floor(n / W), way, q]); q = undefined }
      drain(); row[way] = performance.now() - start
      for (const m of gone) m.isVisible = true
      if (++n % W === 0) { rounds.push(row); row = {} }
      if (n >= W * 50) { a.remove(); c.remove(); done() }
    })
  })
  await sleep(200)
  const timed = rounds.map(() => ({}))
  for (const [k, w, o] of queries) if (gl.getQueryParameter(o, gl.QUERY_RESULT_AVAILABLE)) timed[k][w] = gl.getQueryParameter(o, gl.QUERY_RESULT) / 1e6
  const sorted = (a) => a.filter(Number.isFinite).sort((p, q) => p - q), at = (a, h) => +(a[Math.floor(a.length * h)] ?? NaN).toFixed(1)
  // Median of the paired differences in the quicker half of the rounds, with its quartiles.
  const less = (list, w) => { const mid = at(sorted(list.map((r) => r[''])), 0.5), d = sorted(list.filter((r) => r[''] <= mid).map((r) => r[''] - r[w])); return [at(d, 0.25), at(d, 0.5), at(d, 0.75)] }
  const three = (list) => { const d = sorted(list.map((r) => r[''])); return [0.1, 0.25, 0.5].map((h) => at(d, h)) }
  // The same against the frames that hide nothing, picked by their own speed, so that quick frames are not favoured.
  const fair = (list, w) => { const l = (v) => at(sorted(list.map((r) => r[v])), 0.25); return +((l('') + l('none')) / 2 - l(w)).toFixed(1) }
  const out = { frame: three(rounds), gpu: three(timed) }
  for (const w of ways.slice(1)) out[w] = { frame: less(rounds, w), fair: fair(rounds, w), gpu: less(timed, w), gpuFair: fair(timed, w) }
  const planes = sc.frustumPlanes
  for (const [k, list] of Object.entries(groups())) {
    const seen = list.filter((m) => m.isEnabled() && m.isVisible && m.getTotalIndices() && (m.alwaysSelectAsActiveMesh || m.isInFrustum(planes)))
    Object.assign((out[k] ??= { frame: [], gpu: [] }), { draws: seen.length, triangles: Math.round(seen.reduce((n, m) => n + (m.getTotalIndices() / 3) * Math.max(1, m.forcedInstanceCount || m.instanceCount || m.thinInstanceCount || 1), 0)), names: [...new Set(seen.map((m) => m.material?.name))].slice(0, 9) })
  }
  return out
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
for (const flight of new Set(views.map((v) => v.flight))) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
  await page.addInitScript(() => {
    const post = Worker.prototype.postMessage
    Worker.prototype.postMessage = function (m, ...rest) { if (m?.world?.theme && m.kind) window.__world = m.world; if (m?.cover?.axis) window.__survey = m.cover.axis.length; return post.call(this, m, ...rest) }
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
    await page.route('**/sandbox/land/stands.ts*', async (route) => {
      const response = await route.fetch(), body = await response.text(), mark = /const friends = hire && company\(data\);?/
      if (!mark.test(body)) say('found no patches of trees')
      await route.fulfill({ response, body: body.replace(mark, '$&;window.__patches=patches;').replace(/const crowd = \{[^}]*\};?/, '$&;window.__crowd=crowd;') })
    })
    await page.route('**/sandbox/simulation/sun.ts*', async (route) => {
      const response = await route.fetch(), body = await response.text(), mark = /export function sunOver\([^)]*\)[^{]*\{/
      if (!mark.test(body)) say('the sun of the world was not found')
      await route.fulfill({ response, body: body.replace(mark, '$& if (globalThis.__sunOver) return globalThis.__sunOver;') })
    })
    // Fewer drawn pixels, with the same picture size and the same plants.
    if (process.env.PIXELS)
      await page.route('**/sandbox/light/pipeline.ts*', async (route) => {
        const response = await route.fetch(), body = await response.text(), mark = /(balanced:\s*\{\s*pixels:\s*)([\de_]+)/
        say('pixels', mark.exec(body)?.[2] ?? 'NOT FOUND', 'now', process.env.PIXELS)
        if (!mark.test(body)) throw Error('the number of pixels was not found')
        await route.fulfill({ response, body: body.replace(mark, `$1${process.env.PIXELS}`) })
      })
    const start = Date.now()
    await page.goto(`http://127.0.0.1:${o.port}/sandbox.html?flight=${flight}&${o.query}`, { timeout: 120000 })
    // The first visit makes the server bundle again, and the page must start over.
    for (let k = 0; ; k++)
      try { await page.waitForSelector('#space[data-state=ready]', { timeout: 45000 }); break } catch (e) { if (k > 2) throw e; await page.reload() }
    // Newer versions open before everything is drawn and say when they are done.
    await page
      .waitForFunction(() => !(document.querySelector('[data-scenery]')?.dataset.scenery ?? 'whole').replace('whole', ''), null, { timeout: 240000 })
      .catch(() => say(flight, 'did not finish its scenery'))
    say(flight, 'ready after', ((Date.now() - start) / 1000).toFixed(1), 's')
    await page.evaluate(install)
    await page.evaluate(stage)
    await page.evaluate(survey, flight)
    say(flight, 'world', await page.evaluate(() => window.__worldKey))
    await page.keyboard.press('h')
    await page
      .waitForFunction(() => !window.__light || window.__light.mapped, null, { timeout: 30000 })
      .catch(() => say(flight, 'has no light map'))
    for (const v of views.filter((v) => v.flight === flight)) {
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
      if (v.wood) {
        // The place with the most tall trees around, off any trunk. The same in both versions.
        const spot = await page.evaluate(() => {
          const cell = 10, all = new Map(), key = (i, j) => i + ' ' + j
          for (const p of window.__patches) for (let k = 0; k < p.trees.length; k += 8) {
            const [x, , z, tall] = p.trees.subarray ? p.trees.subarray(k, k + 4) : p.trees.slice(k, k + 4)
            if (tall < 6 || Math.hypot(x, z) > 2500 || Math.hypot(x, z) < 150) continue
            const id = key(Math.floor(x / cell), Math.floor(z / cell)); (all.get(id) ?? all.set(id, []).get(id)).push([x, z, tall])
          }
          const around = (x, z, r) => { const out = []; const n = Math.ceil(r / cell), a = Math.floor(x / cell), b = Math.floor(z / cell); for (let i = a - n; i <= a + n; i++) for (let j = b - n; j <= b + n; j++) for (const t of all.get(key(i, j)) ?? []) if (Math.hypot(t[0] - x, t[1] - z) < r) out.push(t); return out }
          let best = { n: -1 }
          for (const id of all.keys()) { const [i, j] = id.split(' ').map(Number), x = (i + 0.5) * cell, z = (j + 0.5) * cell, near = around(x, z, 30); if (near.length > best.n && near.every((t) => Math.hypot(t[0] - x, t[1] - z) > 1.8)) best = { n: near.length, x, z, near } }
          if (best.n < 1) return
          let way = 0, most = -1
          for (let k = 0; k < 24; k++) { const a = (k / 24) * 2 * Math.PI, n = best.near.filter((t) => { const dx = t[0] - best.x, dz = t[1] - best.z; return (dx * Math.cos(a) + dz * Math.sin(a)) / Math.hypot(dx, dz) > 0.85 }).length; if (n > most) { most = n; way = a } }
          return { n: best.n, ahead: most, far: around(best.x, best.z, 55).length, x: best.x, z: best.z, way, tall: best.near.reduce((n, t) => n + t[2], 0) / best.n }
        })
        if (!spot) { say(v.name, 'found no wood'); continue }
        say(v.name, 'trees within 30 m', spot.n, 'in view', spot.ahead, 'within 55 m', spot.far, 'mean height', spot.tall.toFixed(1), 'at', spot.x, spot.z)
        v.eye = [spot.x, 2, spot.z]; v.at = [spot.x + 20 * Math.cos(spot.way), 3, spot.z + 20 * Math.sin(spot.way)]
      }
      if (v.crown) {
        // A tall tree that stands as free as any, seen from `crown` metres at the height of its crown.
        const spot = await page.evaluate(() => {
          const all = []
          for (const p of window.__patches) for (let k = 0; k < p.trees.length; k += 8) if (Math.hypot(p.trees[k], p.trees[k + 2]) < 1800) all.push([p.trees[k], p.trees[k + 2], p.trees[k + 3]])
          let best
          for (const t of all) {
            if (t[2] < 12 || t[2] > 18 || Math.hypot(t[0], t[1]) < 200) continue
            let free = 30
            for (const o of all) if (o !== t && o[2] > 3) free = Math.min(free, Math.hypot(o[0] - t[0], o[1] - t[1]))
            if (free < 29 && !(best?.free >= free)) best = { t, free }
          }
          return best
        })
        say(v.name, 'tree', JSON.stringify(spot))
        const [x, z, tall] = spot.t
        v.eye = [x - v.crown, 0.55 * tall, z]; v.at = [x, 0.62 * tall, z]
      }
      const aim = () =>
        page.evaluate((v) => {
          const y = (p) => (v.above ? window.__height(p[0], p[2]) : 0)
          window.__sun = v.sun
          // Ahead of the camera: degrees up, and degrees to the right.
          if (v.ahead) {
            const [up, side] = v.ahead.map((d) => (d * Math.PI) / 180), way = Math.atan2(v.at[2] - v.eye[2], v.at[0] - v.eye[0]) + side
            window.__sunOver = [Math.cos(up) * Math.cos(way), Math.sin(up), Math.cos(up) * Math.sin(way)]
          } else window.__sunOver = undefined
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
            const busy = t?.stale || t?.waiting || t?.wanted || r?.waiting || r?.wanted || r?.far?.waiting || r?.far?.wanted || (l && !l.whole)
            window.__calm = busy ? 0 : (window.__calm ?? 0) + 1
            return window.__calm > 3
          },
          null,
          { timeout: v.stones ? 150000 : 60000, polling: 400 },
        )
        .catch(() => say(v.name, 'still waits for ground, stones or grass'))
      if (v.above) await aim()
      await page.waitForTimeout(2000)
      const fault = await page.evaluate(() => document.body.innerText.match(/\w*Error: .*/)?.[0])
      if (fault) throw Error(fault)
      const [median, best] = await page.evaluate(pace)
      await page.evaluate(async () => { for (let calm = 0, last = -1, k = 0; calm < 6 && k < 80; k++) { const w = window.__woods, n = window.__grove?.grown; calm = n === last && !w?.waiting && !w?.sorting ? calm + 1 : 0; last = n; await new Promise((d) => setTimeout(d, 500)) } })
      if (v.wood) say(v.name, 'plants near', JSON.stringify(await page.evaluate((e) => {
        const all = []
        for (const l of window.__crowd?.plants ?? []) for (let k = 0; k < l.length; k += 8) { const far = Math.hypot(l[k] - e[0], l[k + 2] - e[2]); if (far < 4) all.push([+far.toFixed(2), l[k + 7], +l[k + 3].toFixed(2)]) }
        return all.sort((a, b) => a[0] - b[0]).slice(0, 12)
      }, v.eye)))
      if (v.travel) {
        const cdp = await page.context().newCDPSession(page)
        await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 400 })
        const record = async (what, work) => {
          await cdp.send('Profiler.start'); const r = await work(); const { profile } = await cdp.send('Profiler.stop')
          writeFileSync(`${out}/${v.name}-${what}.cpuprofile`, JSON.stringify(profile)); return r
        }
        const flight = async (v) => page.evaluate(async (v) => {
          const e = v.eye, rise = Array.from({ length: 73 }, (_, k) => window.__height(e[0] + 10 * k, e[2])), over = (d) => { const k = Math.floor(d / 10), f = d / 10 - k; return rise[k] * (1 - f) + rise[k + 1] * f }
          await new Promise((d) => setTimeout(d, 1500))
          const start = performance.now()
          let frames = 0
          await new Promise((done) => { const f = (now) => { frames++; const d = Math.max(0, ((now - start) / 1000) * v.travel); if (d > 700) return done(); const x = e[0] + d, g = over(d); window.__lens = { ...v, eye: [x, e[1], e[2]], at: [x + 60, e[1] - 12, e[2] + 20], lift: [g, g] }; requestAnimationFrame(f) }; requestAnimationFrame(f) })
          return frames
        }, v)
        // Processor time of the main thread's tasks, which other programs do not change.
        const traced = []
        cdp.on('Tracing.dataCollected', ({ value }) => { for (const t of value) if (t.name === 'FunctionCall' || t.name === 'FireAnimationFrame' || /RunTask/.test(t.name) || t.name === 'thread_name') traced.push(t) })
        await cdp.send('Tracing.start', { categories: 'devtools.timeline,disabled-by-default-devtools.timeline,toplevel,__metadata', transferMode: 'ReportEvents' })
        await cdp.send('Profiler.start')
        const flown = await flight(v)
        writeFileSync(`${out}/${v.name}-first.cpuprofile`, JSON.stringify((await cdp.send('Profiler.stop')).profile))
        const whole = new Promise((d) => cdp.once('Tracing.tracingComplete', d))
        await cdp.send('Tracing.end'); await whole
        writeFileSync(`${out}/${v.name}-trace.json`, JSON.stringify(traced))
        const main = new Set(traced.filter((t) => t.name === 'thread_name' && t.args.name === 'CrRendererMain').map((t) => t.pid + ' ' + t.tid))
        const cpu = traced.filter((t) => /RunTask/.test(t.name) && main.has(t.pid + ' ' + t.tid)).map((t) => [(t.tdur ?? 0) / 1000, t.dur / 1000]).sort((a, b) => b[0] - a[0])
        const show = (l) => l.slice(0, 16).map((n) => Math.round(n)).join(' ')
        say(v.name, 'frames', flown, '| processor time of tasks', show(cpu.map((t) => t[0])), '| over 16 ms', cpu.filter((t) => t[0] > 16).length, 'over 8 ms', cpu.filter((t) => t[0] > 8).length, '| by the clock', show(cpu.map((t) => t[1]).sort((a, b) => b - a)))
      }
      if (v.stones) say(v.name, 'stones', JSON.stringify(await page.evaluate(() => { const s = window.__stones?.(), planes = window.__scene.frustumPlanes; return { ...s, inView: window.__scene.meshes.filter((m) => m.isEnabled() && m.material?.name === 'Loose rock' && m.isInFrustum(planes)).reduce((n, m) => n + m.getTotalIndices() / 3, 0) } })))
      say(v.name, 'trees', await page.evaluate(() => [(window.__patches ?? []).reduce((n, p) => n + p.trees.length / 8, 0), window.__woods?.drawn, window.__survey, window.__scene.meshes.find((m) => m.name === 'Canopy')?.getTotalIndices() / 3].join(' in all, cards drawn ')))
      if (v.idle) {
        // Where the time of a still picture goes: processor by function, and the frame with the card drained.
        const cdp = await page.context().newCDPSession(page)
        await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 })
        for (let turn = 0; turn < 3; turn++) {
          await cdp.send('Profiler.start')
          const [n, total] = await page.evaluate(() => new Promise((done) => { let n = 0; const from = performance.now(), f = () => { n++; performance.now() - from > 3000 ? done([n, performance.now() - from]) : requestAnimationFrame(f) }; requestAnimationFrame(f) }))
          const { profile } = await cdp.send('Profiler.stop'), own = new Map(), at = new Map(profile.nodes.map((q) => [q.id, q.callFrame]))
          profile.samples.forEach((id, i) => { const c = at.get(id), key = c.functionName + ' ' + c.url.split('/').pop().split('?')[0] + ':' + c.lineNumber; own.set(key, (own.get(key) ?? 0) + Math.min(1500, profile.timeDeltas[i]) / 1000) })
          say(v.name, 'idle', n, 'frames', (total / n).toFixed(1), 'ms each, load', loadavg()[0].toFixed(0), '|', [...own].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, t]) => `${k} ${(t / n).toFixed(2)}`).join(' ; '))
          say(v.name, 'drained', (await page.evaluate(pace)).map((t) => t.toFixed(1)).join(' best '))
        }
        const targets = await page.evaluate(() => window.__scene.textures.map((t) => { const s = t.getSize?.() ?? {}; return [t.name.slice(0, 40), s.width, s.height, t.getInternalTexture?.()?.depth ?? 1] }).filter((t) => t[1] * t[2] * Math.max(1, t[3]) > 1e6).map((t) => t.join('x')))
        say(v.name, 'large textures', targets.join(' ; '))
      }
      if (v.film) {
        // The same path in every version: one picture for each step, after the list of trees has caught up.
        for (let k = 0; k < v.film.frames; k++) {
          await page.evaluate(async ({ v, k }) => {
            const d = Math.hypot(v.at[0] - v.eye[0], v.at[2] - v.eye[2]), go = (k * v.film.step) / d, by = [(v.at[0] - v.eye[0]) * go, (v.at[2] - v.eye[2]) * go]
            const lift = (window.__lift ??= [window.__height(v.eye[0], v.eye[2]), window.__height(v.at[0], v.at[2])])
            window.__lens = { ...v, eye: [v.eye[0] + by[0], v.eye[1], v.eye[2] + by[1]], at: [v.at[0] + by[0], v.at[1], v.at[2] + by[1]], lift }
            for (let n = 0, calm = 0; n < 40 && calm < 5; n++) { await new Promise((d) => requestAnimationFrame(d)); calm = window.__woods?.sorting ? 0 : calm + 1 }
          }, { v, k })
          await page.screenshot({ path: `${out}/${v.name}-${String(k).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 92 })
        }
        await page.evaluate(() => { window.__lift = undefined })
        say(v.name, 'filmed', v.film.frames, 'steps of', v.film.step, 'm')
        continue
      }
      if (v.cost) await page.screenshot({ path: `${out}/${v.name}.jpg`, type: 'jpeg', quality: 90 })
      if (v.cost) say(v.name, JSON.stringify(await page.evaluate(cost, v.split)), 'load', loadavg()[0].toFixed(0))
      if (v.apart)
        for (const part of await page.evaluate(() => [...new Set(window.__scene.meshes.filter((m) => m.isEnabled() && m.isVisible && m.metadata?.skipRadiance).map((m) => (m.material?.name ?? m.name).replace(/^Lawn \d+/, 'Lawn')))])) {
          await page.evaluate((p) => { window.__gone = window.__scene.meshes.filter((m) => m.isVisible && (m.material?.name ?? m.name).replace(/^Lawn \d+/, 'Lawn') === p); for (const m of window.__gone) m.isVisible = false }, part)
          await page.waitForTimeout(500)
          await page.screenshot({ path: `${out}/${v.name}-without-${part.replace(/\W+/g, '-')}.jpg`, type: 'jpeg', quality: 60 })
          await page.evaluate(() => { for (const m of window.__gone) m.isVisible = true })
        }
      await page.screenshot({ path: `${out}/${v.name}.jpg`, type: 'jpeg', quality: 90 })
      say(
        v.name,
        `median ${median.toFixed(1)} ms, best ${best.toFixed(1)} ms, load ${loadavg()[0].toFixed(0)}`,
      )
    }
  } catch (e) {
    failed++
    say(flight, 'FAILED', e.message.slice(0, 500))
    await page.screenshot({ path: `${out}/failed-${flight}.jpg`, type: 'jpeg' }).catch(() => {})
  }
  await page.close()
}
await browser.close()
await server.close()
process.exitCode = failed ? 1 : 0
