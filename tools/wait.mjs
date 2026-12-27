// wait.mjs PKG_JS [speed] : how long a step request waits, asked 60 times a second of a worker thread, without and with ground prepared between the steps as flight.worker.ts does it.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
const R = 1e6, spin = 2 * Math.PI / 28800, rad = Math.PI / 180, sites = { alpine: [51.5795, -132.3993], meadow: [38.0527, -1.3704], ice: [67.3176, 21.7878] }
if (isMainThread) {
  const speed = +(process.argv[3] ?? 250)
  for (const name of Object.keys(sites)) { const hashes = []
    for (const ahead of [false, true]) { const w = new Worker(new URL(import.meta.url), { workerData: { pkg: process.argv[2], name, speed, ahead } }), late = [], hash = createHash('sha256')
      await new Promise(done => w.once('message', done))
      await new Promise(done => { let sent = 0, got = 0; const times = [], t0 = performance.now(), n = 1500
        w.on('message', r => { late.push(performance.now() - times[got++]); hash.update(r); if (got === n) done(); })
        const tick = () => { while (sent < n && performance.now() - t0 >= sent * 1000 / 60) { times.push(performance.now()); w.postMessage(sent++) } if (sent < n) setTimeout(tick, 1) }; tick() })
      hashes.push(hash.digest('hex')); await w.terminate(); late.shift(); late.sort((a, b) => a - b); const q = s => late[Math.floor(s * (late.length - 1))].toFixed(1)
      console.log(name.padEnd(8), speed, 'm/s', ahead ? 'ahead' : 'now  ', 'answer after: middle', q(.5), '95 %', q(.95), '99 %', q(.99), 'worst', q(1), 'ms | over 5 ms', late.filter(v => v > 5).length, 'over 16', late.filter(v => v > 16.7).length, 'of', late.length) }
    console.log('   same answers', hashes[0] === hashes[1]) } process.exit()
} else {
  const { pkg, name, speed, ahead } = workerData, m = await import(pathToFileURL(pkg).href); m.initSync({ module: readFileSync(pkg.replace('.js', '_bg.wasm')) })
  const [lat, lon] = sites[name], world = { theme: name, seed: 2026, port: false, place: [Math.round(lat * 1e6), Math.round(lon * 1e6)], globe: true }, a = lat * rad, o = lon * rad
  const up = [Math.cos(a) * Math.cos(o), Math.cos(a) * Math.sin(o), Math.sin(a)], east = [-Math.sin(o), Math.cos(o), 0], north = [-Math.sin(a) * Math.cos(o), -Math.sin(a) * Math.sin(o), Math.cos(a)]
  const at = (x, z, h, t) => { const l = Math.hypot(R, x, z), n = up.map((u, i) => (u * R + east[i] * x - north[i] * z) / l), q = spin * t, c = Math.cos(q), k = Math.sin(q); return [c * n[0] - k * n[1], k * n[0] + c * n[1], n[2]].map(v => v * (R + h)) }
  const ask = (p, v, t, dt) => m.descent(JSON.stringify({ world, state: { position_m: p, velocity_m_s: v, time_s: t, fuel_kg: 1000 }, dry_kg: 8900, shield_kg: 0, slender_drag: .14, throttle: 0, nose: [1, 0, 0], step_s: dt }))
  const x0 = -4000, p0 = at(x0, 160, 12000, 0); let h = JSON.parse(ask(p0, [-spin * p0[1], spin * p0[0], 0], 0, 0)).ground_m + 200, now, coming = false
  const look = () => { coming = false; if (m.ground_ahead(JSON.stringify({ world, position_m: now.p, velocity_m_s: now.v, time_s: now.t, ahead_s: 2 }))) watch() }, watch = () => { if (!coming) { coming = true; setTimeout(look) } }
  parentPort.on('message', i => { const t = i / 60, x = x0 + speed * t, p = at(x, 160, h, t), n = at(x + speed * .01, 160, h, t + .01), v = p.map((q, j) => (n[j] - q) / .01); let r; try { r = ask(p, v, t, 1 / 60); h = Math.max(h, JSON.parse(r).ground_m + 200) } catch (e) { r = String(e); h += 50 } now = { p, v, t }; parentPort.postMessage(r); if (ahead) watch() })
  parentPort.postMessage('ready')
}
