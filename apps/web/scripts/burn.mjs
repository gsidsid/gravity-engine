// Pictures of the ship under thrust, in real flight.
//   PORT=5396 node tools/burn.mjs OUTDIR PLAN.json [only,names]
// Plan: [{name, query, setup:[["key","z"],["hold","Space"],["wait",800]], shots:[{name, eye:[body xyz], at:[body xyz], fov, world:true, after:ms, frames:n, every:ms}]}]
import { createRequire } from 'node:module'
import { readFileSync, mkdirSync } from 'node:fs'
const { chromium } = createRequire(new URL('../package.json', import.meta.url))('playwright')
const [out, plan, only] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const jobs = JSON.parse(readFileSync(plan)).filter((j) => !only || only.split(',').includes(j.name))
const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER ?? 'chrome' })
const seen = new Set()
const [W, H] = (process.env.SIZE ?? '1440x810').split('x').map(Number)
await Promise.all([...Array(Number(process.env.LANES ?? 1))].map(async () => {
  for (let job; (job = jobs.shift()); ) {
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })
    page.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 600)))
    page.on('console', (m) => {
      if (m.type() !== 'error' && m.type() !== 'warning') return
      const t = m.text(), key = t.slice(0, 160)
      if (seen.has(key) || seen.size > 10) return
      seen.add(key)
      console.log(m.type(), t.split('\n').filter((l) => /ERROR|rror/.test(l)).join('\n').slice(0, 900) || t.slice(0, 400))
    })
    const t0 = Date.now()
    try {
      // Test-only changes to the served page, for states no flight reaches by itself.
      if (job.swap) await page.route('**/sandbox/view/scene.ts*', async (route) => {
        const r = await route.fetch(); let body = await r.text()
        for (const [from, to] of job.swap) { if (!body.includes(from)) console.log(job.name, 'SWAP MISSED', from); body = body.replace(from, to) }
        await route.fulfill({ response: r, body })
      })
      await page.goto(`http://127.0.0.1:${process.env.PORT ?? 5396}/sandbox.html?${job.query}`)
      await page.waitForSelector('#space[data-state=ready]', { timeout: 60000 }).catch(() => console.log(job.name, 'NOT READY'))
      console.log(job.name, 'ready after', Date.now() - t0, 'ms')
      await page.evaluate((v) => {
        window.__view = v
        const root = () => window.__scene.getTransformNodeByName('KESTREL')
        // Body axes: +X nose, +Y up, +Z right. `world` keeps the lens level.
        window.__scene.onBeforeRenderObservable.add(() => {})
        const place = () => {
          const v = window.__view
          if (!v) { window.__lens = undefined; return }
          const m = root().getWorldMatrix().m
          const T = (p) => v.world ? p : [0, 1, 2].map((i) => p[0] * m[i] + p[1] * m[4 + i] + p[2] * m[8 + i])
          window.__lens = { eye: T(v.eye), at: T(v.at), fov: v.fov }
        }
        setInterval(place, 4)
      }, null)
      await page.keyboard.press('h')
      const run = async (steps) => {
        for (const [what, arg] of steps ?? []) {
          if (what === 'key') await page.keyboard.press(arg)
          else if (what === 'hold') await page.keyboard.down(arg)
          else if (what === 'thaw') { await page.keyboard.press('p'); await page.evaluate(() => { window.__frozen = false }) }
          else if (what === 'free') await page.keyboard.up(arg)
          else if (what === 'wait') await page.waitForTimeout(arg)
          else if (what === 'hover') {
            // Fly down to a height and stay there on a steady burn. Runs once per
            // drawn frame inside the page, so a slow machine cannot make it late.
            await page.evaluate((arg) => {
              const held = new Set()
              const key = (code, on) => {
                if (held.has(code) === on) return
                on ? held.add(code) : held.delete(code)
                window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true }))
              }
              const f = (window.__fly = { v: 0, near: false, base: 60, log: [], calm: 0 })
              let h0, t0
              window.__scene.onBeforeRenderObservable.add(() => {
                if (f.off) return
                const e = document.querySelector('[data-clearance]')?.dataset, c = document.querySelector('[data-clock]')?.dataset
                if (!e || !c) return
                const h = +e.clearance, t = +c.clock, now = +e.throttle
                if (!(t > t0)) { if (t0 === undefined) { t0 = t; h0 = h } return }
                f.v += ((h - h0) / (t - t0) - f.v) * 0.7
                h0 = h; t0 = t; f.h = h; f.t = t
                if (f.log.length < 400) f.log.push([+t.toFixed(1), +h.toFixed(1), +f.v.toFixed(1), now, held.has('Space')])
                if (!f.near && h < arg + 5 && Math.abs(f.v) < 3) f.near = true
                if (!f.near) {
                  key('ShiftLeft', now < 99)
                  key('Space', f.v < Math.max(-Math.sqrt(2 * 1.3 * Math.max(0, h - arg)), -12) + Math.max(0, arg - h) * 0.5)
                  return
                }
                const lift = Math.max(-2, Math.min(2, (arg - h) * 0.35)) - f.v
                f.base += Math.max(-0.4, Math.min(0.4, lift * 0.15))
                const want = Math.max(25, Math.min(100, (f.base + lift * 9) / Math.max(0.3, f.up ?? 1)))
                f.lean?.(key)
                key('Space', f.v < 1.5); key('ShiftLeft', want > now + 1.5); key('ControlLeft', want < now - 1.5)
                f.calm = Math.abs(h - arg) < 5 && Math.abs(f.v) < 2 ? f.calm + 1 : 0
              })
            }, arg)
            await page.waitForFunction(() => window.__fly.calm > 12 || (window.__fly.h ?? 9) < 0.1, null, { timeout: 60000, polling: 50 }).catch(() => {})
            console.log(job.name, 'hovers', JSON.stringify(await page.evaluate(() => { const f = window.__fly; return { h: f.h, v: f.v, t: f.t, some: f.log.filter((_, i) => i % 40 === 0) } })))
          }
          else if (what === 'lean') {
            // From the hover, tip the nose over, belly down, and let the thrust carry
            // the ship along. arg: degrees off vertical, seconds to speed up.
            await page.evaluate((deg) => {
              const f = window.__fly, root = window.__scene.getTransformNodeByName('KESTREL')
              const m0 = root.getWorldMatrix().m, k = Math.hypot(m0[4], m0[6]), H = [-m0[4] / k, -m0[6] / k]
              let last, tLast, rate = 0, flip = 1, tried = 0, wrong = 0
              f.leaned = f.t; f.tilts = []
              f.lean = (key) => {
                const m = root.getWorldMatrix().m, l = Math.hypot(m[0], m[1], m[2])
                const a = Math.atan2((m[0] * H[0] + m[2] * H[1]) / l, m[1] / l) * 57.3
                if (last === undefined) { last = a; tLast = f.t; return }
                const w = (a - last) / Math.max(0.001, f.t - tLast), gain = w - rate
                rate = w; last = a; tLast = f.t; f.up = Math.cos(a / 57.3)
                // Which key tips forward is found by trying.
                if (tried && Math.abs(gain) > 0.05) wrong += Math.sign(gain) !== Math.sign(tried) ? 1 : -1
                if (wrong > 4) { flip = -flip; wrong = -4 }
                const push = Math.max(-14, Math.min(14, (deg - a) * 0.7)) - rate
                tried = Math.abs(push) < 1 ? 0 : push
                key('KeyW', tried * flip > 0); key('KeyS', tried * flip < 0)
                f.tilts.push([+f.t.toFixed(1), Math.round(a), +f.h.toFixed(1), +f.v.toFixed(1)])
              }
            }, arg[0])
            await page.waitForFunction((s) => window.__fly.t > window.__fly.leaned + s || window.__fly.h < 0.3, arg[1], { timeout: 60000, polling: 30 }).catch(() => {})
            console.log(job.name, 'leans', JSON.stringify(await page.evaluate(() => { const f = window.__fly.tilts; return f.filter((_, i) => i % Math.ceil(f.length / 24) === 0) })))
          }
          else if (what === 'compare') console.log(job.name, 'airflow, shader against CPU', JSON.stringify(await page.evaluate(async () => {
            const M = await import('/src/sandbox/particles/airflow.ts'), air = new M.Airflow(), n = 512, out = {}
            const gl = document.createElement('canvas').getContext('webgl2'); gl.getExtension('EXT_color_buffer_float')
            const program = gl.createProgram()
            for (const [kind, src] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0.,1.);}'],
              [gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;uniform sampler2D at;out vec4 o;' + M.airflowGLSL + 'void main(){o=airAt(texelFetch(at,ivec2(gl_FragCoord.xy),0).xyz);}']]) {
              const s = gl.createShader(kind); gl.shaderSource(s, src); gl.compileShader(s)
              if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) return gl.getShaderInfoLog(s)
              gl.attachShader(program, s)
            }
            gl.linkProgram(program); gl.useProgram(program)
            const texture = (d) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, n, 1, 0, gl.RGBA, gl.FLOAT, d); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return t }
            const target = texture(null); gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer()); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0); gl.viewport(0, 0, n, 1)
            const u = (name) => gl.getUniformLocation(program, name)
            const base = { origin_m: [120, 20, -40], wind_m_s: [6, 0, -3], gust_m_s: 2, density_kg_m3: 1.2, jets: [], movers: [] }
            const jet = { at: [0, 6, 0], along: [0.28, -0.96, 0], thrust_n: 2e5, speed_m_s: 4511, radius_m: 1.57, ground_m: -8 }
            const mover = { id: 'a', at: [0, 0, 0], velocity_m_s: [60, 0, 5], weight_n: 1.3e5, span_m: 12, drag_m2: 9 }
            for (const [name, more] of Object.entries({ wind: {}, jet: { jets: [jet] }, wake: { movers: [mover] }, all: { jets: [jet, { ...jet, at: [15, 9, 4], thrust_n: 4e4 }], movers: [mover] } })) {
              for (let i = 0; i < 90; i++) air.update({ ...base, ...more, time_s: 1 + i / 30 + 100 * Object.keys(out).length, origin_m: [120 + 2 * i, 20, -40] })
              const p = new Float32Array(n * 4).map((_, i) => i % 4 === 1 ? -8 + Math.random() * 20 : (Math.random() - 0.5) * 80)
              gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texture(p)); gl.uniform1i(u('at'), 0)
              air.bind({ setVector4: (k, v) => gl.uniform4f(u(k), v.x, v.y, v.z, v.w), setArray4: (k, v) => gl.uniform4fv(u(k), v) })
              gl.drawArrays(gl.TRIANGLES, 0, 3)
              const got = new Float32Array(n * 4); gl.readPixels(0, 0, n, 1, gl.RGBA, gl.FLOAT, got)
              let worst = 0, top = 0
              for (let i = 0; i < n; i++) {
                const a = air.at([p[i * 4], p[i * 4 + 1], p[i * 4 + 2]]), s = Math.hypot(a[0], a[1], a[2])
                top = Math.max(top, s); worst = Math.max(worst, Math.hypot(a[0] - got[i * 4], a[1] - got[i * 4 + 1], a[2] - got[i * 4 + 2]) / (1 + s), Math.abs(a[3] - got[i * 4 + 3]))
              }
              out[name] = { worst_share: +worst.toExponential(2), fastest_m_s: +top.toFixed(1) }
            }
            return out
          })))
          else if (what === 'climb') await page.evaluate(() => {
            window.__fly.off = true
            const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true }))
            key('keyup', 'ControlLeft'); key('keyup', 'ShiftLeft'); key('keydown', 'KeyZ'); key('keyup', 'KeyZ'); key('keyup', 'Space'); key('keydown', 'Space')
          })
          else if (what === 'freeze') {
            // Pause the flight in the frame in which the condition first holds.
            await page.evaluate((c) => { const test = new Function('return ' + c), o = window.__scene.onAfterRenderObservable.add(() => { if (!test()) return; o.remove(); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP', bubbles: true })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyP', bubbles: true })); window.__frozen = true; window.__at = JSON.stringify(document.querySelector('[data-clearance]').dataset) }) }, arg)
            await page.waitForFunction(() => window.__frozen, null, { timeout: 30000, polling: 40 }).catch(() => console.log(job.name, 'never froze')); console.log(job.name, 'froze', await page.evaluate(() => window.__at))
          }
          else if (what === 'cost') console.log(job.name, 'cost', arg, await page.evaluate(async (brief) => {
            // My effects shown and hidden in turn, with the GPU drained around each frame.
            const gl = document.querySelector('#space').getContext('webgl2'), px = new Uint8Array(4), sc = window.__scene
            const sync = () => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) }
            const frame = () => new Promise((r) => { let s; sc.onBeforeRenderObservable.addOnce(() => { sync(); s = performance.now() }); sc.onAfterRenderObservable.addOnce(() => { sync(); r(performance.now() - s) }) })
            const mine = (re) => sc.meshes.filter((m) => m.material && re.test(m.material.name))
            const mid = (l) => l.sort((x, y) => x - y)[l.length >> 1]
            const out = {}
            for (const [label, re] of [['noise', /^$/], ['all', /Dust, steam|grit|drive|exhaust|jets, gas|plume/i], ['bodies', /Dust, steam/], ['grit', /grit/i], ['exhaust', /drive|exhaust|jets, gas|plume/i]]) {
              const l = mine(re), on = [], gap = []
              if (brief && !/all|noise/.test(label)) continue
              for (let i = 0; i < (label === 'all' || label === 'noise' ? 45 : 12); i++) {
                l.forEach((m) => (m.isVisible = false)); await frame(); const a = await frame()
                l.forEach((m) => (m.isVisible = true)); await frame(); const b = await frame()
                on.push(b); gap.push(b - a)
              }
              out[label] = mid(gap).toFixed(2) + ' ms of ' + mid(on).toFixed(1) + ' [' + l.map((m) => m.name + (m.isEnabled() ? '' : ' off')).join('; ') + ']'
            }
            const t = window.__light?.targets
            out.drawn = t && t.w + 'x' + t.h
            return JSON.stringify(out, null, 1)
          }, /only/.test(arg)))
          else if (what === 'settle') {
            // The belly engines hold the height. K sinks and I climbs until the ship is where it should hang.
            await page.evaluate((goal) => {
              const f = (window.__settle = { calm: 0, log: [] }), held = new Set()
              const key = (code, on) => {
                if (held.has(code) === on) return
                on ? held.add(code) : held.delete(code)
                window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true }))
              }
              f.key = key
              window.__scene.onBeforeRenderObservable.add(() => {
                if (f.off) return
                const h = +(document.querySelector('[data-clearance]')?.dataset.clearance ?? NaN)
                if (!Number.isFinite(h)) return
                f.h = h; if (f.log.length < 900) f.log.push(+h.toFixed(1))
                key('KeyK', h > goal + 1.2); key('KeyI', h < goal - 1.2)
                f.calm = Math.abs(h - goal) < 2 ? f.calm + 1 : 0
              })
            }, arg)
            await page.waitForFunction(() => window.__settle.calm > 25, null, { timeout: 60000, polling: 50 }).catch(() => console.log(job.name, 'did not settle'))
            console.log(job.name, 'settles', JSON.stringify(await page.evaluate(() => { const f = window.__settle; return { h: f.h, some: f.log.filter((_, i) => i % 40 === 0) } })))
          }
          else if (what === 'parts') {
            // Where a frame goes: script and graphics time, flight running and paused, then each part shown and hidden in turn.
            const res = await page.evaluate(async () => {
              const sc = window.__scene, gl = document.querySelector('#space').getContext('webgl2'), px = new Uint8Array(4)
              const sync = () => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) }
              const mid = (l) => l.sort((x, y) => x - y)[l.length >> 1]
              // One whole animation frame: update + draw calls, then the wait for the card.
              const frame = () => new Promise((r) => requestAnimationFrame((t0) => { const a = performance.now(); sync(); const b = performance.now(); setTimeout(() => {}, 0); requestAnimationFrame(() => { r({ gpu: b - a }) }) }))
              const drawn = () => new Promise((r) => { let s; sc.onBeforeRenderObservable.addOnce(() => { sync(); s = performance.now() }); sc.onAfterRenderObservable.addOnce(() => { const c = performance.now(); sync(); r([performance.now() - s, c - s]) }) })
              const pace = async (n = 40) => { const l = []; let last; for (let i = 0; i <= n; i++) await new Promise((r) => requestAnimationFrame(() => { sync(); const t = performance.now(); if (last) l.push(t - last); last = t; r() })); l.sort((a, b) => a - b); return { best: +l[0].toFixed(1), median: +l[l.length >> 1].toFixed(1), p90: +l[Math.floor(l.length * .9)].toFixed(1) } }
              const { airflowOf } = await import('/src/sandbox/particles/airflow.ts'), air = airflowOf(sc)
              const out = { size: [gl.drawingBufferWidth, gl.drawingBufferHeight], pace: await pace() }
              const re = (r) => (on) => sc.meshes.filter((m) => m.material && r.test(m.material.name)).forEach((m) => (m.isVisible = on))
              const own = air.update
              const parts = {
                noise: () => {},
                effects: re(/Dust, steam|grit|drive|exhaust|jets, gas|plume|outflow/i),
                bodies: re(/Dust, steam/), grit: re(/grit/i),
                wind: (on) => { air.update = on ? own : (s) => own.call(air, { ...s, jets: [], movers: [] }) },
                halos: (on) => { if (window.__light?.haze) window.__light.haze.on = on },
              }
              for (const [k, set] of Object.entries(parts)) {
                const gap = [], cpu = [], whole = []
                for (let i = 0; i < 14; i++) {
                  set(false); await drawn(); const a = await drawn(); set(true); await drawn(); const b = await drawn()
                  gap.push(b[0] - a[0]); cpu.push(b[1] - a[1]); whole.push(b[0])
                }
                out[k] = `${mid(gap).toFixed(2)} ms (script ${mid(cpu).toFixed(2)}) of ${mid(whole).toFixed(1)}`
              }
              out.names = [...new Set(sc.meshes.filter((m) => m.isEnabled() && m.isVisible && m.material).map((m) => m.material.name))].join('; ').slice(0, 900)
              out.stats = window.__effects?.stats
              return out
            })
            console.log(job.name, 'parts', JSON.stringify(res, null, 1))
            const cdp = await page.context().newCDPSession(page)
            await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 })
            for (const state of ['running', 'paused']) {
              if (state === 'paused') { await page.keyboard.press('p'); await page.waitForTimeout(600) }
              await page.evaluate(() => { window.__drawn = 0; window.__count ??= window.__scene.onAfterRenderObservable.add(() => window.__drawn++) })
              await cdp.send('Profiler.start'); await page.waitForTimeout(3000)
              const { profile } = await cdp.send('Profiler.stop')
              const drawn = await page.evaluate(() => window.__drawn), nodes = new Map(profile.nodes.map((n) => [n.id, n])), up = new Map()
              for (const n of profile.nodes) for (const c of n.children ?? []) up.set(c, n.id)
              const self = {}, total = {}
              profile.samples.forEach((id, i) => {
                const ms = profile.timeDeltas[i] / 1000, tag = (n) => n.callFrame.functionName + ' ' + n.callFrame.url.split('/').slice(-2).join('/').split('?')[0] + ':' + n.callFrame.lineNumber
                const me = tag(nodes.get(id)); self[me] = (self[me] ?? 0) + ms
                const seen = new Set(); for (let k = id; k; k = up.get(k)) { const t = tag(nodes.get(k)); if (!seen.has(t)) { seen.add(t); total[t] = (total[t] ?? 0) + ms } }
              })
              const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => (v / drawn).toFixed(2) + ' ' + k).join('\n    ')
              console.log(job.name, state, drawn, 'frames in 3 s. Script ms per frame, own time:\n    ' + top(self, 22) + '\n  with what it calls:\n    ' + top(total, 45))
            }
            await page.keyboard.press('p')
          }
          else if (what === 'eval') console.log(job.name, 'eval', JSON.stringify(await page.evaluate(arg)))
          else if (what === 'until') await page.waitForFunction(arg, null, { timeout: 30000, polling: 40 }).catch(() => console.log(job.name, 'gave up on', arg))
        }
      }
      await run(job.setup)
      for (const s of job.shots) {
        await run(s.setup)
        await page.evaluate((s) => { window.__view = s.eye ? s : null }, s)
        await page.waitForTimeout(s.after ?? 700)
        if (s.pair) {
          // The same moment twice: with the exhaust and wakes in the shared wind, and without.
          await page.screenshot({ path: `${out}/${job.name}-${s.name}-with.jpg`, type: 'jpeg', quality: 90 })
          console.log(job.name, s.name, 'wind', JSON.stringify(await page.evaluate(async () => {
            const { airflowOf } = await import('/src/sandbox/particles/airflow.ts'), air = airflowOf(window.__scene), own = air.update
            const seen = { jets: air.burning.length, thrust_n: air.burning.map((j) => Math.round(j.thrust_n)), ground_m: air.burning.map((j) => +j.ground_m?.toFixed(1)), peak: +(air.peak ?? 0).toFixed?.(1) }
            air.update = (state) => own.call(air, { ...state, jets: [], movers: [] })
            window.__calm = () => (air.update = own)
            return seen
          })))
          await page.waitForTimeout(1500)
          await page.screenshot({ path: `${out}/${job.name}-${s.name}-without.jpg`, type: 'jpeg', quality: 90 })
          console.log(job.name, s.name, 'jets left', await page.evaluate(async () => { const n = (await import('/src/sandbox/particles/airflow.ts')).airflowOf(window.__scene).burning.length; window.__calm(); return n }))
          continue
        }
        const stamps = []
        for (let i = 0; i < (s.frames ?? 1); i++) {
          await page.screenshot({ path: `${out}/${job.name}-${s.name}${s.frames ? '-' + String(i).padStart(2, '0') : ''}.jpg`, type: 'jpeg', quality: 90 })
          if (s.frames) stamps.push(await page.evaluate(() => +document.querySelector('[data-clock]').dataset.clock))
          if (s.every) await page.waitForTimeout(s.every)
        }
        if (stamps.length) console.log(job.name, 'stamps', stamps.join(' '))
        const d = await page.evaluate(() => { const e = document.querySelector('[data-clearance]')?.dataset ?? {}; return { clearance: e.clearance, burn: e.burn, throttle: e.throttle } })
        console.log(job.name, s.name, JSON.stringify(d))
      }
    } catch (e) { console.log(job.name, 'FAILED', e.message.slice(0, 300)) } finally { await page.close() }
  }
}))
await browser.close()
