// touch.mjs PKG_JS : ships that sink onto the ground of the globe, each step from the state of the one before, without and with prepared ground.
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
const load = async n => { const m = await import(pathToFileURL(process.argv[2]).href + '?' + n); m.initSync({ module: readFileSync(process.argv[2].replace('.js', '_bg.wasm')) }); return m }
const R = 1e6, spin = 2 * Math.PI / 28800, rad = Math.PI / 180, sites = { alpine: [51.5795, -132.3993], meadow: [38.0527, -1.3704], ice: [67.3176, 21.7878] }
for (const [name, [lat, lon]] of Object.entries(sites)) { const out = []
  for (const ahead of [false, true]) { const m = await load(name + ahead), world = { theme: name, seed: 2026, port: false, place: [Math.round(lat * 1e6), Math.round(lon * 1e6)], globe: true }, a = lat * rad, o = lon * rad, up = [Math.cos(a) * Math.cos(o), Math.cos(a) * Math.sin(o), Math.sin(a)], east = [-Math.sin(o), Math.cos(o), 0]
    let power = 0; const ask = (s, dt) => m.descent(JSON.stringify({ world, state: s, dry_kg: 8900, shield_kg: 0, throttle: power, nose: up, step_s: dt })), turn = p => [-spin * p[1], spin * p[0], 0]
    let p = up.map(v => v * (R + 9000)); const g = JSON.parse(ask({ position_m: p, velocity_m_s: turn(p), time_s: 0, fuel_kg: 1000 }, 0)).ground_m
    p = up.map(v => v * (R + g + 40)); let s = { position_m: p, velocity_m_s: turn(p).map((v, i) => v + .3 * east[i] - 1.5 * up[i]), time_s: 0, fuel_kg: 1000 }, r, n = 0; const hash = createHash('sha256')
    for (; n < 4000; n++) { const q = s.position_m, l = Math.hypot(...q), t = turn(q), fall = s.velocity_m_s.reduce((e, v, i) => e + (v - t[i]) * q[i] / l, 0); power = Math.max(0, Math.min(1, power + .08 * (-1.2 - fall) - .0)); const text = ask(s, 1 / 60); hash.update(text); r = JSON.parse(text); s = r.state; if (r.landed || r.crashed || !s) break; if (ahead) m.ground_ahead(JSON.stringify({ world, position_m: s.position_m, velocity_m_s: s.velocity_m_s, time_s: s.time_s, ahead_s: 2 })) }
    out.push(hash.digest('hex')); console.log(name, ahead ? 'ahead' : 'now', 'steps', n + 1, 'landed', r.landed, 'crashed', r.crashed, 'speed', r.speed_m_s ?? r.impact_m_s ?? '', 'at', s?.time_s?.toFixed(3), 's') }
  console.log('   same', out[0] === out[1]) }
