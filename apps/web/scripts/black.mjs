// Loads one flight many times, each in a new browser, and tells how often the
// browser loses its graphics context, when, and what its graphics process says.
//   node scripts/black.mjs FLIGHT TIMES
// Every third load also measures the time that the graphics card takes for each
// shader. The waiting splits up its work, so count the lost loads without it.
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { execSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

// Runs in the page before all else: lost contexts, long frames, slow calls and
// links, and the bytes asked for textures, buffers and drawing targets.
const watch = () => {
  const log = (window.__log = { lost: [], frames: [], slow: [], links: [], bytes: {}, peak: 0, refused: [] })
  const now = () => Math.round(performance.now())
  for (const kind of ['webglcontextlost', 'webglcontextrestored', 'webglcontextcreationerror'])
    addEventListener(kind, (e) => log.lost.push([kind, now(), e.statusMessage ?? '']), true)
  const P = WebGL2RenderingContext.prototype, size = new WeakMap(), live = { texture: 0, buffer: 0, target: 0 }
  log.live = live
  const total = () => { const t = live.texture + live.buffer + live.target; if (t > log.peak) { log.peak = t; log.at = now(); log.bytes = { ...live } } }
  const set = (kind, o, n) => { if (!o) return; live[kind] += n - (size.get(o) ?? 0); size.set(o, n); total() }
  const wrap = (name, after, before) => {
    const f = P[name]
    if (f) P[name] = function (...a) {
      const kept = before?.call(this, a), t = performance.now(), r = f.apply(this, a), d = performance.now() - t
      if (d > 30) log.slow.push([name, now(), Math.round(d)])
      after?.call(this, a, r, d, kept)
      return r
    }
  }
  const per = (gl, f) => ({ [gl.RGBA16F]: 8, [gl.RGBA32F]: 16, [gl.R32F]: 4, [gl.R8]: 1, [gl.RG8]: 2, [gl.RG16F]: 4, [gl.R16F]: 2, [gl.DEPTH_COMPONENT16]: 2, [gl.DEPTH32F_STENCIL8]: 8, [gl.RG32F]: 8, [gl.RGB16F]: 8, [gl.R8UI]: 1, [gl.R16UI]: 2, [gl.LUMINANCE]: 1, [gl.RED]: 1 })[f] ?? 4
  const point = { 35866: 35869, 32879: 32874, 3553: 32873, 34067: 34068 }
  const bound = (gl, target) => gl.getParameter(point[target] ?? (target >= 34069 && target <= 34074 ? 34068 : 32873))
  const mips = (n, l) => (l > 1 ? (n * 4) / 3 : n)
  wrap('texStorage2D', function ([t, l, f, w, h]) { set('texture', bound(this, t), mips(w * h * per(this, f) * (t === 34067 ? 6 : 1), l)) })
  wrap('texStorage3D', function ([t, l, f, w, h, d]) { set('texture', bound(this, t), mips(w * h * d * per(this, f), l)) })
  wrap('texImage2D', function (a) { if (a[1] !== 0) return; const o = a.length > 6 ? a[3] * a[4] : (a[5]?.width ?? 0) * (a[5]?.height ?? 0); set('texture', bound(this, a[0]), o * per(this, a[2]) * (a[0] === 3553 ? 1 : 6)) })
  wrap('texImage3D', function (a) { if (a[1] === 0) set('texture', bound(this, a[0]), a[3] * a[4] * a[5] * per(this, a[2])) })
  wrap('generateMipmap', function ([t]) { const o = bound(this, t); if (o && !o.mips) { o.mips = true; set('texture', o, (size.get(o) ?? 0) * 4 / 3) } })
  wrap('renderbufferStorage', function ([, f, w, h]) { set('target', this.getParameter(this.RENDERBUFFER_BINDING), w * h * per(this, f)) })
  wrap('renderbufferStorageMultisample', function ([, n, f, w, h]) { set('target', this.getParameter(this.RENDERBUFFER_BINDING), Math.max(1, n) * w * h * per(this, f)) })
  const slot = { 34962: 34964, 34963: 34965, 35345: 35368, 35982: 35983, 36662: 36662, 36663: 36663 }
  wrap('bufferData', function ([t, d]) { if (slot[t]) set('buffer', this.getParameter(slot[t]), typeof d === 'number' ? d : (d?.byteLength ?? 0)) })
  for (const [n, k] of [['deleteTexture', 'texture'], ['deleteBuffer', 'buffer'], ['deleteRenderbuffer', 'target']]) wrap(n, function ([o]) { if (o && size.has(o)) { live[k] -= size.get(o); size.delete(o) } })
  // A link is done when the browser says so. Asking every frame doesn't block.
  const open = new Map(), text = new WeakMap(), parts = new WeakMap()
  wrap('shaderSource', ([s, t]) => text.set(s, t))
  wrap('attachShader', ([p, s]) => parts.set(p, (parts.get(p) ?? '') + (text.get(s) ?? '')))
  wrap('linkProgram', function ([p]) { const t = parts.get(p) ?? ''; open.set(p, { gl: this, start: performance.now(), kB: Math.round(t.length / 1000), name: (t.match(/SHADER_NAME (?:fragment:)?([^\n]*)/g) ?? []).at(-1)?.slice(12, 70) ?? '' }) })
  for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'readPixels', 'getProgramParameter', 'getShaderParameter', 'getUniformLocation', 'clientWaitSync', 'texSubImage2D', 'texSubImage3D', 'bufferSubData', 'getError', 'compileShader', 'useProgram', 'finish', 'blitFramebuffer']) wrap(n)
  let last = performance.now()
  const tick = (t) => {
    log.frames.push([Math.round(t), Math.round(t - last)]); last = t
    for (const [p, o] of open) {
      const x = (o.x ??= o.gl.getExtension('KHR_parallel_shader_compile'))
      if (o.gl.isContextLost()) { open.clear(); break }
      if (!x || o.gl.getProgramParameter(p, x.COMPLETION_STATUS_KHR)) { open.delete(p); log.links.push([Math.round(performance.now() - o.start), Math.round(o.start), o.kB, o.name]) }
    }
    const c = document.querySelector('#space')
    if (c && (c.dataset.scenery === 'whole' || (c.dataset.scenery === undefined && c.dataset.state === 'ready'))) log.whole ??= now()
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  log.left = () => open.size
}
// Runs in the page: what every frame draws, by shader. A shader is named by its
// size and the first pictures it reads. When asked, it also waits for the
// graphics card after each shader, and so tells how long the card took for it.
const trail = (timed) => {
  const P = WebGL2RenderingContext.prototype, text = new WeakMap(), parts = new WeakMap(), names = new WeakMap(), used = new WeakSet()
  const t = (window.__trail = { frames: [], slow: [] })
  let now = {}, program, key = '-', piece = [0, 0, ''], tiny, busy = false, since = 0, began = performance.now()
  const wrap = (name, f) => { const g = P[name]; P[name] = function (...a) { if (!busy) f.call(this, a); return g.apply(this, a) } }
  wrap('shaderSource', ([s, x]) => text.set(s, x))
  wrap('attachShader', ([p, s]) => parts.set(p, (parts.get(p) ?? '') + (text.get(s) ?? '')))
  const nameOf = (p) => {
    if (!p) return '-'
    if (!names.has(p)) {
      const x = parts.get(p) ?? ''
      names.set(p, Math.round(x.length / 1000) + 'k ' + [...new Set([...x.matchAll(/uniform [a-z ]*(?:sampler\w+) (\w+)/g)].map((m) => m[1]))].slice(0, 5).join(','))
    }
    return names.get(p)
  }
  const wait = (gl) => {
    busy = true
    const d = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING), q = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), cut = gl.isEnabled(gl.SCISSOR_TEST), mask = gl.getParameter(gl.COLOR_WRITEMASK)
    if (!tiny) {
      const b = gl.getParameter(gl.RENDERBUFFER_BINDING), o = gl.createRenderbuffer()
      tiny = gl.createFramebuffer()
      gl.bindRenderbuffer(gl.RENDERBUFFER, o); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, 1, 1)
      gl.bindFramebuffer(gl.FRAMEBUFFER, tiny); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, o)
      gl.bindRenderbuffer(gl.RENDERBUFFER, b)
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, tiny); gl.disable(gl.SCISSOR_TEST); gl.colorMask(true, true, true, true)
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 1])
    const pack = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack)
    gl.colorMask(...mask); if (cut) gl.enable(gl.SCISSOR_TEST)
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, d); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, q)
    busy = false
  }
  const close = (gl) => {
    if (gl.isContextLost()) return void ((since = 0), (tiny = undefined))
    if (!timed || !since || !window.__log?.whole || performance.now() < window.__log.whole + 5000) return void (since = 0)
    wait(gl)
    const ms = performance.now() - since
    if (now[key]) now[key][3] = Math.round((now[key][3] ?? 0) + ms)
    if (ms > 150) t.slow.push([Math.round(performance.now()), Math.round(ms), key, ...piece])
    since = 0
  }
  wrap('useProgram', function ([p]) { if (p !== program) { close(this); program = p } })
  // Each side of a cube is a piece of its own, so a first drawing that is slow
  // because of its shader can be told from many that are slow for their size.
  wrap('bindFramebuffer', function () { close(this) })
  wrap('framebufferTexture2D', function () { close(this) })
  const draw = (n, many) => wrap(n, function (a) {
    const v = this.getParameter(this.VIEWPORT), k = nameOf(program) + (v && v[2] <= 256 ? ' @' + v[2] : ''), w = (now[k] ??= [0, 0, 0]), first = !used.has(program ?? t)
    if (first && program) used.add(program), (w.first = true)
    const c = n.startsWith('drawArrays') ? a[2] : a[1]
    w[0]++; w[1] += c * (many ? a[a.length - 1] : 1); w[2] += v ? (v[2] * v[3]) / 1e6 : 0
    if (!since) (since = performance.now()), (piece = [0, 0, ''])
    key = k; piece[0]++; piece[1] += c * (many ? a[a.length - 1] : 1); if (first && program) piece[2] = 'first'
  })
  draw('drawArrays'); draw('drawElements'); draw('drawArraysInstanced', true); draw('drawElementsInstanced', true)
  const tick = () => {
    const at = performance.now(), dt = at - began
    began = at
    const list = Object.entries(now).map(([n, w]) => [n, w[0], w[1], +w[2].toFixed(1), w[3] ?? 0, w.first ? 'new' : ''])
    t.frames.push([Math.round(at), Math.round(dt), list])
    if (t.frames.length > 400) t.frames.shift()
    now = {}
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}
const [flight = 'forest', times = '8'] = process.argv.slice(2)
process.chdir(fileURLToPath(new URL('../', import.meta.url)))
// Straight down onto the pad at the port, a hover over the trees in the forest.
const start = flight === 'dustport' ? { east: 0, south: 0, height: 105, velocity: [0, -9, 0] } : { east: -778, south: -2300, height: 62, velocity: [0, 0, 0] }
const server = await createServer({
  server: { host: '127.0.0.1', port: 0, hmr: false },
  logLevel: 'error',
  plugins: [{
    name: 'start', enforce: 'pre',
    transform(code, id) {
      const head = /export function approachFor\([^)]*\)\s*\{/
      if (/view\/scene\.ts/.test(id)) {
        const get = 'rehearsal??=fitOut(),clamp((now-lastly)/3,4,40)))rehearsed=true'
        if (!code.includes(get)) return void console.log('no marks for the cockpit')
        return code.replace(get, 'rehearsal??=(window.__fit=performance.now(),fitOut()),clamp((now-lastly)/3,4,40))){rehearsed=true;window.__fitted=performance.now()}')
      }
      if (/simulation\/worlds\.ts/.test(id)) { if (!/^(forest|dustport)$/.test(flight)) return; if (!head.test(code)) throw Error('The start is set elsewhere now'); return code.replace(head, (f) => f + `return ${JSON.stringify(start)} as never;`) }
    },
  }],
})
await server.listen()
const sh = (c) => { try { return execSync(c, { encoding: 'utf8' }).trim() } catch { return '?' } }
console.log('machine', sh('sysctl -n machdep.cpu.brand_string hw.memsize').replace('\n', ' '))
const lost = {}
let ran = 0
for (let i = 0; i < +times; i++) {
  const said = new Map()
  const note = (m) => { m = m.replace(/^.*?\] ?/, '').slice(0, 220); if (/gpu|metal|context|watchdog|memory|angle|lost/i.test(m)) said.set(m, (said.get(m) ?? 0) + 1) }
  const kind = i % 3 === 2 ? 'measured' : 'as it is'
  const browser = await chromium.launch({
    channel: process.env.GRAVITY_BROWSER, args: ['--mute-audio', '--enable-logging=stderr'],
    logger: { isEnabled: (n) => n === 'browser', log: (_, __, m) => String(m).split('\n').forEach(note) },
  })
  const t0 = Date.now(), at = () => ((Date.now() - t0) / 1000).toFixed(0)
  let state = 'ok', ready = '-', scenery = '-'
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
    page.setDefaultTimeout(150000)
    page.on('console', (m) => /context|lost|GL_|gpu/i.test(m.text()) && note('] page: ' + m.text()))
    page.on('pageerror', (e) => said.set('page error: ' + e.message.slice(0, 160), 1))
    await page.addInitScript(watch)
    await page.addInitScript(trail, kind === 'measured')
    await page.addInitScript(() => {
      window.addEventListener('webglcontextlost', () => (window.__dark ??= performance.now() / 1000), true)
    })
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/sandbox.html?flight=${flight}`)
    await page.waitForFunction(() => window.__dark || document.querySelector('#space[data-state=ready]'))
    ready = at()
    await page.waitForFunction(() => window.__dark || !(document.querySelector('[data-scenery]')?.dataset.scenery ?? 'whole').replace('whole', ''), null, { timeout: 60000 }).catch(() => (state = 'ok, scenery unfinished'))
    scenery = at()
    await page.waitForFunction(() => window.__dark, null, { timeout: 75000 }).catch(() => {})
    if (await page.evaluate(() => window.__dark)) await page.waitForTimeout(3000)
    const facts = await page.evaluate(() => {
      const wide = { 1: 4, 2: 2 }, deep = { 0: 1, 4: 3, 6: 1, 7: 2, 8: 1, 11: 4 }
      let bytes = 0, n = 0
      for (const t of window.__scene?.getEngine().getLoadedTexturesCache() ?? []) {
        n++
        bytes += (t.width || 0) * (t.height || 0) * Math.max(1, t.depth || 1) * (t.isCube ? 6 : 1) * (wide[t.type] ?? 1) * (deep[t.format] ?? 4) * (t.generateMipMaps ? 1.33 : 1) * Math.max(1, t.samples || 1)
      }
      return { dark: window.__dark, textures: n, texture_mb: Math.round(bytes / 1e6), heap_mb: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e6) }
    })
    const run = await page.evaluate(() => {
      const l = window.__log, MB = (x) => Math.round(x / 1048576), end = (window.__dark ?? performance.now() / 1000) * 1000
      const top = (a, k) => [...a].sort((x, y) => y[k] - x[k])
      return {
        asked_mb: MB(l.peak), at_s: Math.round((l.at ?? 0) / 1000), links: l.links.length, open_links: l.left(), cockpit_s: [window.__fit, window.__fitted].map((x) => x && Math.round(x / 1000)),
        long_frames: top(l.frames, 1).slice(0, 5), slow_links: top(l.links, 0).slice(0, 5), slow_calls: top(l.slow, 2).slice(0, 6),
        last_links: l.links.filter((x) => x[1] + x[0] > end - 25000).slice(-5), last_slow: l.slow.filter((x) => x[1] > end - 25000).slice(-6), last_frames: l.frames.filter((x) => x[1] > 400 && x[0] > end - 25000).slice(-6),
      }
    })
    if (facts.dark) state = 'LOST at ' + facts.dark.toFixed(0) + ' s'
    const gpu = sh("ps -axo rss,command | grep 'type=gpu-process' | grep -v grep | sort -rn | head -1 | awk '{print int($1/1024)}'")
    console.log(`load ${i + 1}: ${state} | ${kind} | ready ${ready} s, scenery ${scenery} s | ${JSON.stringify(facts)} | gpu process ${gpu} MB | ${sh('sysctl -n vm.swapusage')}`)
    console.log('   run ' + JSON.stringify(run))
    const passes = await page.evaluate(() => {
      const t = window.__trail, end = (window.__dark ?? performance.now() / 1000) * 1000
      const top = (l) => [...[...l].sort((a, b) => b[2] - a[2]).slice(0, 3), ...[...l].sort((a, b) => b[3] - a[3]).slice(0, 4), ...[...l].sort((a, b) => b[4] - a[4]).slice(0, 3), ...l.filter((x) => x[5]).slice(0, 8)].filter((x, i, a) => a.indexOf(x) === i)
      const near = t.frames.filter((f) => f[0] < end + 200)
      const odd = [...near.slice(-5), ...near.filter((f) => f[1] > 900)].filter((x, i, a) => a.indexOf(x) === i).slice(0, 12)
      return { slow: [...t.slow].filter((x) => x[0] < end + 200).sort((a, b) => b[1] - a[1]).slice(0, 12), frames: odd.map(([at, ms, l]) => ({ at, ms, shaders: l.length, draws: l.reduce((n, x) => n + x[1], 0), points: l.reduce((n, x) => n + x[2], 0), top: top(l) })), whole: window.__log.whole }
    })
    for (const x of passes.slow) console.log('   slow ' + JSON.stringify(x))
    for (const x of passes.frames) console.log('   frame ' + JSON.stringify(x).slice(0, 1500))
    if (facts.dark) {
      lost[kind] = (lost[kind] ?? 0) + 1
      console.log(sh(`log show --last 90s --style compact --predicate 'process CONTAINS "Chrom" AND eventMessage CONTAINS "command buffer"' | tail -5 | cut -c1-260`).replace(/^/gm, '   system '))
    }
  } catch (e) {
    console.log(`load ${i + 1}: FAILED at ${at()} s, ready ${ready}: ${e.message.split('\n')[0].slice(0, 200)}`)
  }
  ran++
  for (const [m, n] of [...said].slice(0, 14)) console.log(`   ${n}x ${m}`)
  await browser.close().catch(() => {})
}
console.log(`RESULT lost ${JSON.stringify(lost)} of ${ran} loads, a third of them measured`)
await server.close()
process.exit(0)
