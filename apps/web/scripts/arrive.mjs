// Times how a place appears, from the start of the page, in finished builds.
//   node scripts/arrive.mjs FLIGHT,... WxH VISITS OUT NAME=DIST...
// Builds take turns, so that all of them see the same machine. The second visit
// keeps what the browser stored on the first.
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
const { chromium } = createRequire(new URL('../package.json', import.meta.url))('playwright')
const [flights, size, visits, out, ...builds] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number)
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary' }
mkdirSync(out, { recursive: true })
const serve = async (dist) => {
  const root = resolve(dist)
  const server = createServer((q, r) => {
    const path = join(root, decodeURIComponent(q.url.split('?')[0]))
    if (!existsSync(path) || !statSync(path).isFile()) return r.writeHead(404).end()
    r.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream', 'cache-control': 'max-age=3600' }).end(readFileSync(path))
  }).listen(0, '127.0.0.1')
  await new Promise((done) => server.once('listening', done))
  return { server, url: `http://127.0.0.1:${server.address().port}` }
}
const watch = () => {
  const log = (window.__log = { fades: [], frames: [], tiles: [], jobs: {} })
  const now = () => Math.round(performance.now())
  const animate = Element.prototype.animate
  Element.prototype.animate = function (...a) {
    if (this.tagName === 'CANVAS') log.fades.push(now())
    return animate.apply(this, a)
  }
  const Native = Worker
  window.Worker = class extends Native {
    constructor(url, o) {
      super(url, o)
      if (!String(url).includes('landscape')) return
      this.land = true
      this.addEventListener('message', (e) => {
        if (e.data.kind === 'tile') log.tiles.push(now())
        const job = (log.jobs[e.data.kind] ??= [0, 0])
        job[0]++
        job[1] += performance.now() - this.asked
      })
    }
    postMessage(m, o) {
      if (this.land && m.kind !== 'roads') { this.asked = performance.now(); log.asked ??= now() }
      super.postMessage(m, o)
    }
  }
  document.addEventListener('webglcontextlost', () => { log.lost ??= now() }, true)
  let last = 0
  const tick = (t) => {
    const c = document.querySelector('#space')
    if (c?.dataset.state === 'ready') {
      log.ground ??= now()
      if (last && t - last > 400) performance.mark('gap', { startTime: t, detail: Math.round(t - last) })
      if (last) log.frames.push([Math.round(t), Math.round(t - last)])
      last = t
      if (c.dataset.scenery === undefined || c.dataset.scenery === 'whole') log.whole ??= now()
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}
// What every frame asks of the graphics card. Only with COUNT=1: it costs time itself.
const count = () => {
  const P = WebGL2RenderingContext.prototype, seen = new WeakSet(), log = (window.__calls = [])
  let now = {}, program
  const add = (k, n = 1) => { now[k] = (now[k] ?? 0) + n }
  const wrap = (name, before) => { const f = P[name]; if (f) P[name] = function (...a) { before.call(this, a); const t = performance.now(), r = f.apply(this, a), d = performance.now() - t; if (d > 4) add('ms ' + name, Math.round(d)); return r } }
  const names = new WeakMap(), text = new WeakMap()
  wrap('shaderSource', ([s, t]) => text.set(s, t))
  wrap('attachShader', ([p, s]) => names.set(p, (names.get(p) ?? 0) + (text.get(s)?.length ?? 0)))
  wrap('linkProgram', () => add('links'))
  wrap('useProgram', ([p]) => { program = p })
  for (const d of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements'])
    wrap(d, () => { add('draws'); if (program && !seen.has(program)) { seen.add(program); add('first draws'); add('first kB', Math.round((names.get(program) ?? 0) / 1000)) } })
  wrap('bufferData', ([, d]) => { add('buffers'); add('buffer kB', Math.round((d?.byteLength ?? d ?? 0) / 1000)) })
  wrap('bufferSubData', ([, , d]) => add('sub kB', Math.round((d?.byteLength ?? 0) / 1000)))
  for (const t of ['texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D', 'texStorage2D', 'texStorage3D', 'compressedTexImage2D', 'compressedTexSubImage2D']) wrap(t, (a) => { add(t); const d = a.at(-1); add('texture kB', Math.round((d?.byteLength ?? (d?.width ? d.width * d.height * 4 : 0)) / 1000)) })
  for (const k of ['generateMipmap', 'bindFramebuffer', 'blitFramebuffer', 'createFramebuffer', 'readPixels', 'finish', 'flush', 'clientWaitSync', 'getError', 'checkFramebufferStatus', 'getBufferSubData']) wrap(k, () => add(k))
  const tick = (t) => { log.push([Math.round(t), now]); now = {}; requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
}
const browser = await chromium.launch(process.platform === 'darwin' ? { channel: 'chromium', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] } : { executablePath: '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const served = await Promise.all(builds.map(async (b) => ({ name: b.split('=')[0], ...(await serve(b.split('=')[1])) })))
const rows = []
for (const flight of flights.split(','))
  for (let turn = 0; turn < Number(visits); turn++)
    for (const { name, url } of turn % 2 ? [...served].reverse() : served) {
      const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 })
      for (const visit of [1, 2]) {
        const page = await context.newPage(), errors = []
        page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)))
        await page.addInitScript(watch)
        if (process.env.COUNT) await page.addInitScript(count)
        let cdp
        if (process.env.PROFILE) {
          cdp = await context.newCDPSession(page)
          await cdp.send('Profiler.enable')
          await cdp.send('Profiler.setSamplingInterval', { interval: 1000 })
          await cdp.send('Profiler.start')
        }
        if (process.env.TRACE)
          await browser.startTracing(page, { path: join(out, `${flight}-${name}-${turn}-${visit}.trace.json`), categories: ['gpu', 'gpu.angle', 'angle', 'cc', 'viz', 'toplevel', 'blink.user_timing', 'disabled-by-default-gpu.service', 'disabled-by-default-gpu.decoder', '__metadata'] })
        await page.goto(`${url}/sandbox.html?flight=${flight}`)
        const row = { flight, name, turn, visit }
        try {
          if (cdp) {
            await page.waitForFunction(() => window.__log.whole, null, { timeout: 150000 })
            const { profile } = await cdp.send('Profiler.stop')
            writeFileSync(join(out, `${flight}-${name}-${turn}-${visit}.cpuprofile`), JSON.stringify(profile))
          }
          await page.waitForFunction(() => window.__log.whole, null, { timeout: 150000 })
          // The last tiles are here when none came for two seconds.
          await page.waitForFunction(() => performance.now() - Math.max(window.__log.whole, window.__log.tiles.at(-1) ?? 0) > 2000, null, { timeout: 20000 }).catch(() => {})
        } catch (e) { errors.push(e.message.split('\n')[0]) }
        if (process.env.TRACE) await browser.stopTracing()
        const log = await page.evaluate(() => window.__log)
        const long = log.frames.filter(([t]) => t < (log.whole ?? Infinity) + 1000).map((f) => f[1]).sort((a, b) => b - a)
        Object.assign(row, { ground: log.ground, port: log.fades[0], whole: log.whole, tiles: log.tiles.at(-1), count: log.tiles.length, fades: log.fades, asked: log.asked, lost: log.lost, jobs: Object.fromEntries(Object.entries(log.jobs).map(([k, [n, t]]) => [k, `${n} x ${Math.round(t / n)} ms`])), longest: long.slice(0, 5), gaps: log.frames.filter((f) => f[1] > 400).map(([t, d]) => [t - d, d]), over50: long.filter((d) => d > 50).length, errors })
        if (!rows.length) console.log(await page.evaluate(() => {
          const g = document.createElement('canvas').getContext('webgl2'), x = g?.getExtension('WEBGL_debug_renderer_info')
          return `drawn by ${x && g.getParameter(x.UNMASKED_RENDERER_WEBGL)}, ${navigator.hardwareConcurrency} cores`
        }))
        rows.push(row)
        if (process.env.COUNT) {
          const calls = await page.evaluate(() => window.__calls)
          for (const [from, long] of row.gaps.filter((g) => g[1] > 700)) {
            const i = calls.findIndex(([t]) => t >= from + long - 2)
            console.log(`${name} visit ${visit}: ${long} ms from ${from}`)
            for (const [t, c] of calls.slice(Math.max(0, i - 4), i + 2)) console.log('   ', t, JSON.stringify(c))
          }
        }
        if (cdp) writeFileSync(join(out, `${flight}-${name}-${turn}-${visit}.gaps.json`), JSON.stringify(row.gaps))
        console.log(JSON.stringify(row))
        if (!turn && visit === 1) await page.screenshot({ path: join(out, `${flight}-${name}.png`) })
        await page.close()
      }
      await context.close()
    }
const middle = (a) => a.filter((x) => x !== undefined).sort((x, y) => x - y)[Math.floor(a.length / 2)]
console.log('\nmedian seconds from page start')
for (const flight of flights.split(','))
  for (const visit of [1, 2])
    for (const { name } of served) {
      const mine = rows.filter((r) => r.flight === flight && r.name === name && r.visit === visit)
      const s = (k) => ((middle(mine.map((r) => r[k])) ?? NaN) / 1000).toFixed(1)
      console.log(`${flight} visit ${visit} ${name}: first request ${s('asked')}, ground ${s('ground')}, port ${s('port')}, whole ${s('whole')}, last tile ${s('tiles')}, longest frame ${middle(mine.map((r) => r.longest[0]))} ms, over 50 ms ${middle(mine.map((r) => r.over50))}`)
    }
writeFileSync(join(out, 'times.json'), JSON.stringify(rows, null, 1))
await browser.close()
for (const { server } of served) server.close()
