// Measure what a player waits for and sees: first load, time to first control, frame
// times on a fixed camera path and graphics memory. Targets are in spec 14.2.
//
//   node scripts/budget.mjs --size    check dist/ against the size limit, no browser
//   node scripts/budget.mjs           measure, write artifacts/budget.json
//   node scripts/budget.mjs --quick   the same with one run a scene, to try a change
//   node scripts/budget.mjs --save    also replace evidence/presentation-budget.json,
//                                     only on a quiet machine with a graphics card
//
// Exit status 1 means a target was missed. The report is written first.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import os from 'node:os'
import { join, relative } from 'node:path'
import { gzipSync } from 'node:zlib'
import { chromium } from 'playwright'
import { revision } from './browser.mjs'

const MIB = 2 ** 20
// The whole build may be larger than what one page loads first. It should get
// back under the first limit when sound and art load on demand.
const BUILD_BYTES = 14 * MIB
const LIMIT = { load_bytes: 12 * MIB, frame_ms: 1000 / 60, reduced_frame_ms: 1000 / 30 }
// A common home connection. Every response shares it.
const LINK = { mbit_s: 25, round_trip_ms: 40 }
const SIZE = { width: 1920, height: 1080 }

const WARM_S = 4
const PATH_S = 12
const types = {
  html: 'text/html',
  js: 'text/javascript',
  css: 'text/css',
  wasm: 'application/wasm',
  json: 'application/json',
  svg: 'image/svg+xml',
  jpg: 'image/jpeg',
  png: 'image/png',
}
const args = process.argv.slice(2)
const quick = args.includes('--quick')
const RUNS = quick ? 1 : 3
if (args.some((a) => !['--size', '--quick', '--save'].includes(a))) {
  console.error('usage: node scripts/budget.mjs [--size | --quick | --save]')
  process.exit(2)
}

/** Each file as a host with ordinary gzip would send it. */
function pack(folder) {
  const files = new Map()
  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const path = join(entry.parentPath, entry.name)
    const raw = readFileSync(path)
    const small = gzipSync(raw, { level: 9 })
    const gzip = small.length < raw.length
    files.set('/' + relative(folder, path).replaceAll('\\', '/'), {
      body: gzip ? small : raw,
      gzip,
      raw: raw.length,
      sha256: createHash('sha256').update(raw).digest('hex'),
    })
  }
  return files
}
const total = (files) => [...files.values()].reduce((n, f) => n + f.body.length, 0)

if (args.includes('--size')) {
  // Needs no graphics card. The full measurement checks what a page loads first.
  const files = pack('dist')
  const bytes = total(files)
  if (!files.has('/index.html')) throw Error('Build first: npm run build')
  const limit = BUILD_BYTES / MIB
  console.log(
    `Whole build: ${(bytes / MIB).toFixed(2)} MiB compressed, ${files.size} files, limit ${limit} MiB`,
  )
  if (bytes > BUILD_BYTES) {
    const largest = [...files].sort((a, b) => b[1].body.length - a[1].body.length).slice(0, 8)
    console.error('A page loads only part of this, so run the full measurement. Largest files:')
    for (const [name, f] of largest) console.error(`${f.body.length} ${name}`)
    process.exit(1)
  }
  process.exit(0)
}

const scenes = [
  { name: 'orbit', path: '/index.html', ready: 'canvas[data-status=ready]', canvas: 'canvas' },
  { name: 'orbit-reduced', path: '/index.html', ready: 'canvas[data-status=ready]', canvas: 'canvas' },
  { name: 'sandbox', path: '/sandbox.html?flight=station', ready: '#space[data-state=ready]', canvas: '#space' },
  {
    name: 'sandbox-terrain',
    path: '/sandbox.html?flight=marsh&seed=7',
    ready: '#space[data-state=ready][data-detail=true]',
    // Plants follow the ground. Frames and memory are measured with them.
    whole: '#space[data-scenery=whole]',
    canvas: '#space',
  },
]

/** Runs in the page before its own code. Notes when it is ready and first obeys. */
function watch({ ready, orbit }) {
  const marks = (window.budget = {})
  let before
  const poll = () => {
    if (marks.ready_ms === undefined) {
      if (document.querySelector(ready) && !document.querySelector('.loading'))
        marks.ready_ms = performance.now()
    } else if (orbit) {
      // Play must move the clock.
      const canvas = document.querySelector('canvas')
      if (before === undefined) {
        before = Number(canvas.dataset.atUs)
        ;[...document.querySelectorAll('button')]
          .find((b) => [b.getAttribute('aria-label'), b.title, b.textContent.trim()].includes('Play'))
          .click()
      } else if (Number(canvas.dataset.atUs) > before) marks.control_ms = performance.now()
    } else {
      // Full throttle must register.
      const main = document.querySelector('main')
      if (main.dataset.throttle === '100') marks.control_ms = performance.now()
      else if (!before) {
        before = true
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyZ', key: 'z', bubbles: true }))
      }
    }
    if (marks.control_ms === undefined) requestAnimationFrame(poll)
  }
  requestAnimationFrame(poll)
}

/** Runs in the page before its own code. Counts what it asks WebGL to allocate. */
function meter() {
  const P = WebGL2RenderingContext.prototype
  const held = new Map()
  const now = { textures: 0, buffers: 0, targets: 0 }
  const state = (window.memory = { now, peak: 0, peak_parts: {}, unknown: [] })
  const set = (object, slot, kind, bytes) => {
    if (!object) return
    const slots = held.get(object) ?? held.set(object, new Map()).get(object)
    now[kind] += bytes - (slots.get(slot)?.bytes ?? 0)
    slots.set(slot, { kind, bytes })
    const sum = now.textures + now.buffers + now.targets
    if (sum > state.peak) {
      state.peak = sum
      state.peak_parts = { ...now }
    }
  }
  const drop = (object) => {
    for (const { kind, bytes } of held.get(object)?.values() ?? []) now[kind] -= bytes
    held.delete(object)
  }
  // Bits per pixel of sized formats. A format that is missing here is reported.
  const G = WebGL2RenderingContext
  const bits = {}
  const put = (n, names) => names.split(' ').forEach((k) => (bits[G[k]] = n))
  put(8, 'R8 R8UI R8I LUMINANCE ALPHA RED STENCIL_INDEX8')
  put(16, 'RG8 R16F R16UI R16I LUMINANCE_ALPHA RG RGB565 RGBA4 RGB5_A1 DEPTH_COMPONENT16')
  put(
    32,
    'RGB8 RGB SRGB8 RGBA8 RGBA SRGB8_ALPHA8 RGB10_A2 R11F_G11F_B10F RGB9_E5 RG16F R32F R32UI R32I',
  )
  put(
    32,
    'RGBA8UI RGBA8I DEPTH_COMPONENT24 DEPTH24_STENCIL8 DEPTH_COMPONENT32F DEPTH_COMPONENT DEPTH_STENCIL',
  )
  put(64, 'RGBA16F RGB16F RG32F RGBA16UI RG32UI DEPTH32F_STENCIL8')
  put(128, 'RGBA32F RGB32F RGBA32UI')
  const size = (format, type, w, h, d = 1) => {
    let n = bits[format]
    if (n === undefined) {
      if (!state.unknown.includes(format)) state.unknown.push(format)
      n = 32
    }
    // An unsized format takes its depth from the type.
    if ([G.RGBA, G.RGB].includes(format)) n = { [G.FLOAT]: 128, [G.HALF_FLOAT]: 64 }[type] ?? n
    return (w * h * d * n) / 8
  }
  const wrap = (name, after) => {
    const old = P[name]
    P[name] = function (...a) {
      const out = old.apply(this, a)
      after(this, a, out)
      return out
    }
  }
  const cube = (t) => t >= G.TEXTURE_CUBE_MAP_POSITIVE_X && t <= G.TEXTURE_CUBE_MAP_NEGATIVE_Z
  const binding = {
    [G.TEXTURE_2D]: G.TEXTURE_BINDING_2D,
    [G.TEXTURE_3D]: G.TEXTURE_BINDING_3D,
    [G.TEXTURE_2D_ARRAY]: G.TEXTURE_BINDING_2D_ARRAY,
    [G.TEXTURE_CUBE_MAP]: G.TEXTURE_BINDING_CUBE_MAP,
  }
  const bound = (gl, t) => gl.getParameter(binding[cube(t) ? G.TEXTURE_CUBE_MAP : t])
  wrap('texImage2D', (gl, a) => {
    const [target, level, format] = a
    const source = a[5]
    const [w, h, type] =
      a.length >= 8
        ? [a[3], a[4], a[7]]
        : [
            source.videoWidth ?? source.naturalWidth ?? source.width,
            source.videoHeight ?? source.naturalHeight ?? source.height,
            a[4],
          ]
    set(bound(gl, target), target + ':' + level, 'textures', size(format, type, w, h))
  })
  wrap('texImage3D', (gl, a) =>
    set(bound(gl, a[0]), a[0] + ':' + a[1], 'textures', size(a[2], a[8], a[3], a[4], a[5])),
  )
  const chain = (levels, format, w, h, d, shrink) => {
    let n = 0
    for (let i = 0; i < levels; i++)
      n += size(format, 0, Math.max(1, w >> i), Math.max(1, h >> i), shrink ? Math.max(1, d >> i) : d)
    return n
  }
  wrap('texStorage2D', (gl, [t, n, f, w, h]) =>
    set(bound(gl, t), 'all', 'textures', chain(n, f, w, h, t === G.TEXTURE_CUBE_MAP ? 6 : 1)),
  )
  wrap('texStorage3D', (gl, [t, n, f, w, h, d]) =>
    set(bound(gl, t), 'all', 'textures', chain(n, f, w, h, d, t === G.TEXTURE_3D)),
  )
  wrap('compressedTexImage2D', (gl, a) => {
    const data = a[6]
    set(
      bound(gl, a[0]),
      a[0] + ':' + a[1],
      'textures',
      typeof data === 'number' ? data : data.byteLength,
    )
  })
  wrap('generateMipmap', (gl, [t]) => {
    const texture = bound(gl, t)
    const slots = held.get(texture)
    if (!slots || slots.has('all')) return
    let base = 0
    for (const [slot, { bytes }] of slots) if (String(slot).endsWith(':0')) base += bytes
    for (const slot of [...slots.keys()])
      if (!String(slot).endsWith(':0')) set(texture, slot, 'textures', 0)
    set(texture, 'mips', 'textures', base / 3)
  })
  wrap('bufferData', (gl, [t, data]) => {
    const name = {
      [G.ARRAY_BUFFER]: G.ARRAY_BUFFER_BINDING,
      [G.ELEMENT_ARRAY_BUFFER]: G.ELEMENT_ARRAY_BUFFER_BINDING,
      [G.UNIFORM_BUFFER]: G.UNIFORM_BUFFER_BINDING,
      [G.PIXEL_PACK_BUFFER]: G.PIXEL_PACK_BUFFER_BINDING,
      [G.PIXEL_UNPACK_BUFFER]: G.PIXEL_UNPACK_BUFFER_BINDING,
      [G.COPY_READ_BUFFER]: G.COPY_READ_BUFFER_BINDING,
      [G.COPY_WRITE_BUFFER]: G.COPY_WRITE_BUFFER_BINDING,
      [G.TRANSFORM_FEEDBACK_BUFFER]: G.TRANSFORM_FEEDBACK_BUFFER_BINDING,
    }[t]
    set(
      gl.getParameter(name),
      'all',
      'buffers',
      typeof data === 'number' ? data : (data?.byteLength ?? 0),
    )
  })
  wrap('renderbufferStorage', (gl, [t, f, w, h]) =>
    set(gl.getParameter(G.RENDERBUFFER_BINDING), 'all', 'targets', size(f, 0, w, h)),
  )
  wrap('renderbufferStorageMultisample', (gl, [t, n, f, w, h]) =>
    set(gl.getParameter(G.RENDERBUFFER_BINDING), 'all', 'targets', size(f, 0, w, h) * Math.max(1, n)),
  )
  for (const kind of ['Texture', 'Buffer', 'Renderbuffer']) wrap('delete' + kind, (gl, [o]) => drop(o))
}

/** Runs in the page. The camera position depends only on the time since the start. */
function fly({ selector, seconds, orbit }) {
  const canvas = document.querySelector(selector)
  const box = canvas.getBoundingClientRect()
  const at = (t) => [
    box.left + box.width * (0.5 + 0.22 * Math.sin((2 * Math.PI * t) / 6)),
    box.top + box.height * (0.42 + 0.1 * Math.sin((2 * Math.PI * t) / 4)),
  ]
  const send = (type, t) => {
    const [clientX, clientY] = at(t)
    canvas.dispatchEvent(
      new PointerEvent(type, {
        clientX,
        clientY,
        pointerId: 1,
        pointerType: 'mouse',
        isPrimary: true,
        bubbles: true,
        cancelable: true,
        button: type === 'pointermove' ? -1 : 0,
        buttons: type === 'pointerup' ? 0 : 1,
      }),
    )
  }
  // The sandbox goes from outside the ship to the cockpit, back out, to the map and home.
  const wheel = orbit
    ? [
        [3, -300],
        [6, 600],
        [9, -300],
      ]
    : [
        [2.5, -490],
        [5, 490],
        [7.5, 980],
        [10, -980],
      ]
  return new Promise((done) => {
    const gaps = []
    const views = new Set()
    let first, last
    const frame = (now) => {
      if (first === undefined) {
        first = now
        send('pointerdown', 0)
      } else gaps.push(now - last)
      last = now
      const t = (now - first) / 1000
      send('pointermove', t)
      // Where the page says its camera is, to prove that the path was flown.
      views.add(orbit ? canvas.dataset.ship : document.querySelector('main').dataset.navigation)
      while (wheel.length && wheel[0][0] <= t) {
        const [clientX, clientY] = at(t)
        canvas.dispatchEvent(
          new WheelEvent('wheel', {
            deltaY: wheel.shift()[1],
            clientX,
            clientY,
            bubbles: true,
            cancelable: true,
          }),
        )
      }
      if (t < seconds) return requestAnimationFrame(frame)
      send('pointerup', t)
      done({ gaps, views: [...views] })
    }
    requestAnimationFrame(frame)
  })
}

const round = (n, places = 2) => Number(n.toFixed(places))
function spread(gaps) {
  const sorted = gaps.toSorted((a, b) => a - b)
  const at = (q) => round(sorted[Math.min(sorted.length - 1, Math.ceil(q * sorted.length) - 1)])
  return { frames: gaps.length, p50: at(0.5), p95: at(0.95), p99: at(0.99), max: at(1) }
}

/** Serve one build. With a link, all responses share its rate, workers included. */
async function serve(files) {
  const sent = []
  let link,
    free = 0
  const server = createServer(async (request, response) => {
    const url = new URL(request.url, 'http://localhost')
    const name = url.pathname === '/' ? '/index.html' : url.pathname
    const file = files.get(name)
    if (!file) return response.writeHead(404).end()
    const entry = { name, at: Date.now(), bytes: file.body.length }
    sent.push(entry)
    const type = types[name.split('.').pop()] ?? 'application/octet-stream'
    const headers = {
      'content-type': type,
      'content-length': file.body.length,
      'cache-control': 'max-age=3600',
    }
    if (file.gzip) headers['content-encoding'] = 'gzip'
    const mine = link
    if (mine) await new Promise((r) => setTimeout(r, mine.round_trip_ms))
    response.writeHead(200, headers)
    if (!mine) return response.end(file.body)
    for (let i = 0; i < file.body.length && !response.destroyed; i += 16384) {
      const part = file.body.subarray(i, i + 16384)
      free = Math.max(free, performance.now()) + (part.length * 8) / (mine.mbit_s * 1000)
      const wait = free - performance.now()
      if (wait > 1) await new Promise((r) => setTimeout(r, wait))
      response.write(part)
    }
    response.end()
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  return {
    url: 'http://127.0.0.1:' + server.address().port,
    limit(next) {
      link = next
      free = 0
      return sent.splice(0)
    },
    sent,
    close: () => {
      server.closeAllConnections()
      return new Promise((r) => server.close(r))
    },
  }
}

async function open(browser, server, scene, scripts) {
  const context = await browser.newContext({ viewport: SIZE, deviceScaleFactor: 1 })
  const page = await context.newPage()
  page.setDefaultTimeout(90000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  for (const [script, value] of scripts) await page.addInitScript(script, value)
  await page.goto(server.url + scene.path, { waitUntil: 'commit' })
  await page.waitForSelector(scene.ready)
  await page.waitForFunction(() => !document.querySelector('.loading'))
  if (scene.whole) await page.waitForSelector(scene.whole)
  return { context, page, errors }
}
async function reduce(page, scene) {
  if (scene.name !== 'orbit-reduced') return
  await page.getByTitle('View layers').click()
  await page.getByRole('button', { name: 'Reduced detail', exact: true }).click()
  await page.getByTitle('View layers').click()
}

const source = revision()
const folder = 'artifacts/budget-dist'
const build = spawnSync(
  process.execPath,
  [
    'node_modules/vite/bin/vite.js',
    'build',
    '--logLevel',
    'error',
    '--outDir',
    folder,
    '--emptyOutDir',
  ],
  { stdio: 'inherit' },
)
if (build.status !== 0) throw Error('Vite failed')
// Later edits do not matter: everything below uses this one build, held in memory.
if (revision() !== source) throw Error('Sources changed during the build. Run it again.')
const files = pack(folder)
rmSync(folder, { recursive: true })
const server = await serve(files)
const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER ?? 'chrome' })
const results = []
const loads = []
const busy = () => loads.push(round(os.loadavg()[0]))
let device
try {
  for (const scene of scenes) {
    const orbit = scene.path.startsWith('/index')
    const result = { scene: scene.name, page: scene.path, runs: [] }
    results.push(result)
    busy()

    // One load over the stated connection, with an empty cache, then memory on the path.
    server.limit(LINK)
    const first = await open(browser, server, scene, [[watch, { ready: scene.ready, orbit }], [meter]])
    await first.page.waitForFunction(() => window.budget.control_ms !== undefined)
    const marks = await first.page.evaluate(() => ({
      ...window.budget,
      origin: performance.timeOrigin,
    }))
    const loaded = server.limit().filter((f) => f.at <= marks.origin + marks.ready_ms)
    result.first_load = {
      bytes: loaded.reduce((n, f) => n + f.bytes, 0),
      files: loaded.length,
      first_view_ms: Math.round(marks.ready_ms),
      first_control_ms: Math.round(marks.control_ms),
    }
    await reduce(first.page, scene)
    await first.page.evaluate(fly, { selector: scene.canvas, seconds: PATH_S, orbit })
    const { memory, screen } = await first.page.evaluate((selector) => {
      const gl = document.querySelector(selector).getContext('webgl2')
      const info = gl.getExtension('WEBGL_debug_renderer_info')
      return {
        memory: window.memory,
        screen: {
          device: gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
          width: gl.drawingBufferWidth,
          height: gl.drawingBufferHeight,
          samples: gl.getParameter(gl.SAMPLES),
        },
      }
    }, scene.canvas)
    device = screen.device
    result.drawing = { width: screen.width, height: screen.height, samples: screen.samples }
    // Colour and depth for every sample, one resolved image and one on display.
    const canvas = screen.width * screen.height * 4 * (Math.max(1, screen.samples) * 2 + 2)
    result.graphics_memory = {
      peak_mib: round((memory.peak + canvas) / MIB, 1),
      textures_mib: round((memory.peak_parts.textures ?? 0) / MIB, 1),
      buffers_mib: round((memory.peak_parts.buffers ?? 0) / MIB, 1),
      render_targets_mib: round((memory.peak_parts.targets ?? 0) / MIB, 1),
      canvas_mib: round(canvas / MIB, 1),
      unknown_formats: memory.unknown,
    }
    result.errors = first.errors
    await first.context.close()

    // Frame times come from separate visits without the memory counter.
    for (let i = 0; i < RUNS; i++) {
      busy()
      const { context, page, errors } = await open(browser, server, scene, [])
      await reduce(page, scene)
      await page.waitForTimeout(WARM_S * 1000)
      const { gaps, views } = await page.evaluate(fly, {
        selector: scene.canvas,
        seconds: PATH_S,
        orbit,
      })
      // The orbit view turns all the way through. The sandbox must reach the cockpit
      // (level 1) and the map (level 4).
      const flown = orbit
        ? views.length > 60
        : ['1.0000', '4.0000'].every((level) => views.includes(level))
      if (!flown) throw Error(scene.name + ': the camera did not follow the path')
      if (i === 0) await page.screenshot({ path: `artifacts/budget-${scene.name}.png` })
      const budget = scene.name === 'orbit-reduced' ? LIMIT.reduced_frame_ms : LIMIT.frame_ms
      result.runs.push({
        ...spread(gaps),
        mean_fps: round((1000 * gaps.length) / gaps.reduce((a, b) => a + b, 0), 1),
        // The screen shows a frame on its next refresh, so a frame is late once it
        // takes half a refresh longer than its budget.
        late: gaps.filter((g) => g > budget + 1000 / 120).length,
      })
      result.errors.push(...errors)
      await context.close()
    }
    console.error(
      scene.name,
      JSON.stringify({ ...result.first_load, ...result.graphics_memory }),
      JSON.stringify(result.runs),
    )
  }
} finally {
  await browser.close()
  await server.close()
}
busy()

const missed = []
for (const { scene, first_load, runs, errors } of results) {
  if (first_load.bytes > LIMIT.load_bytes) missed.push(`${scene}: first load is over 12 MiB`)
  const budget = scene === 'orbit-reduced' ? LIMIT.reduced_frame_ms : LIMIT.frame_ms
  const slow = runs.filter((r) => r.p95 > budget + 1000 / 120).length
  if (slow)
    missed.push(`${scene}: p95 frame time over ${round(budget, 1)} ms in ${slow} of ${RUNS} runs`)
  if (errors.length) missed.push(`${scene}: ${errors.length} browser errors`)
}
const hardware = !/swiftshader|llvmpipe|software/i.test(device)
// Other work on the machine shows up as late frames that are not the page's fault.
const quiet = Math.max(...loads) < os.availableParallelism() / 2
const report = {
  command: 'npm --prefix apps/web exec -- node scripts/budget.mjs',
  revision: source,
  machine: {
    system: `${os.platform()} ${os.release()} ${os.arch()}`,
    cpu: os.cpus()[0].model,
    cores: os.availableParallelism(),
    memory_gib: os.totalmem() / 2 ** 30,
    graphics: device,
    browser: browser.version(),
    load_average: loads,
  },
  hardware,
  quiet,
  method: {
    viewport: SIZE,
    connection: LINK,
    encoding: 'gzip',
    runs: RUNS,
    warm_up_s: WARM_S,
    path_s: PATH_S,
    frame_times: 'milliseconds between animation frames, headless, paced by the browser',
    graphics_memory: 'allocations requested through WebGL plus an estimate for the canvas',
  },
  limits: LIMIT,
  build: {
    files: files.size,
    bytes: total(files),
    wasm_bytes: [...files].find(([n]) => n.endsWith('.wasm'))?.[1].raw,
  },
  results,
  missed,
}
const text = JSON.stringify(report, null, 2) + '\n'
writeFileSync('artifacts/budget.json', text)
console.log(missed.length ? 'Missed:\n' + missed.join('\n') : 'Every target met')
if (args.includes('--save')) {
  if (!hardware || !quiet || quick) {
    console.error(
      `Not saved: ${!hardware ? 'no graphics card' : quick ? 'a quick run is not evidence' : 'the machine was busy'}`,
    )
    process.exit(3)
  }
  writeFileSync('../../evidence/presentation-budget.json', text)
}
process.exitCode = missed.length ? 1 : 0
