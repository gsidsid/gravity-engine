// node region.mjs WORLD [VIEW | only]: settle a region, look closer where the
// camera stands, and write a scene of it. Views: far, near, stand.
import { fileURLToPath } from 'node:url'
import { Scene } from './scene.mjs'
const G = new URL('../../apps/web/src/sandbox/genesis/', import.meta.url).href
const { worlds } = await import(G + 'testworlds.ts')
const { settle, refine } = await import(G + 'processes.ts')
const { place, cover, litter, plants, mineral, ripples } = await import(G + 'matter.ts')
const { child, at, draw, fractal, mix, rise, clamp, log2 } = await import(G + 'exact.ts')
const { block, hull } = await import(G + 'blocks.ts')
// Only the camera is chosen per world, never anything about the ground.
// Place as a share of the region, heading in turns (0 looks to -z), height
// above the ground, downward look as a slope, and how far it zooms in.
const views = {
  temperate: { cell: 60, far: [0.5, 0.95, 0, 900, 0.16, [3, 3]], near: [0.42, 0.62, 0.05, 60, 0.12, [5, 5]], stand: [0.42, 0.6, 0.1, 1.8, 0.08, [5, 6, 6]] },
  lee: { cell: 250, far: [0.5, 0.98, 0, 3500, 0.2, [3, 3]], near: [0.5, 0.6, 0, 300, 0.15, [6, 5]], stand: [0.5, 0.6, 0, 1.8, 0.08, [6, 6, 6]] },
  moon: { cell: 70, far: [0.5, 0.98, 0, 2500, 0.3, [3, 3]], near: [0.4, 0.55, 0.05, 60, 0.12, [5, 5]], stand: [0.4, 0.5, 0.05, 1.7, 0.09, [5, 5, 5]] },
  asteroid: { cell: 1, far: [0.5, 1.05, 0, 120, 0.6, [3, 3]], near: [0.5, 0.6, 0, 14, 0.3, [5]], stand: [0.5, 0.6, 0, 1.7, 0.1, [6]] },
  mars: { cell: 70, far: [0.5, 0.98, 0, 1800, 0.25, [3, 3]], near: [0.5, 0.6, 0, 60, 0.12, [5, 5]], stand: [0.5, 0.6, 0, 1.9, 0.09, [6, 6, 6]] },
  titan: { cell: 70, far: [0.5, 0.98, 0, 1800, 0.25, [3, 3]], near: [0.4, 0.7, 0, 60, 0.12, [5, 5]], stand: [0.575, 0.38, 0, 1.3, 0.12, [5, 5, 6]] },
  cliffs: { cell: 60, far: [0.5, 0.98, 0, 1500, 0.2, [3, 3]], near: [0.5, 0.6, 0, 100, 0.12, [5, 5]], stand: [0.5, 0.6, 0, 1.8, 0.05, [5, 5, 5]] },
  rockrain: { cell: 50, far: [0.5, 0.98, 0, 900, 0.18, [3, 3]], near: [0.4, 0.6, 0, 40, 0.1, [5, 5]], stand: [0.4, 0.6, 0, 1.8, 0.05, [5, 5, 5]] },
}
const name = process.argv[2], w = worlds[name], mode = process.argv[3] ?? 'far', view = views[name]
const n = 320, cell = view.cell, span = n * cell
const seconds = (t) => ((performance.now() - t) / 1000).toFixed(1) + 's'
let t = performance.now()
const { ground, active, times } = settle(w, n, cell)
const r = ground.regime
console.log(name, `settled in ${seconds(t)}`, 'active:', active.map((a) => `${a.name} ${a.rate.toPrecision(2)}`).join(', '))
console.log('  ms', Object.entries(times).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(' '))
console.log(`  wall ${r.wall_m.toPrecision(3)} m, smallest crater ${r.crater_m.toPrecision(2)} m, bowls to ${(r.bowl_m / 1000).toPrecision(2)} km, wind ${r.wind.toFixed(2)}, ripples ${r.ripple_m.toPrecision(2)} m, first dunes ${r.dune_m.toPrecision(2)} m, great ${r.great_dune_m.toPrecision(2)} m, fines ${r.fines.toFixed(2)}`)
if (mode !== 'only') {
let [fx, fz, turns, above, down, zooms] = view[mode in view ? mode : 'far']
if (process.argv[4]) [fx, fz, turns, above, down] = process.argv[4].split(',').map((v, i) => (v === '' ? [fx, fz, turns, above, down][i] : Number(v)))
let ex = fx * span, ez = fz * span, yaw = turns * 2 * Math.PI, dir = [Math.sin(yaw), -Math.cos(yaw)]
const detail = child(ground.key, 41), scene = new Scene(), fov = 0.85
const heat = (k) => [rise(k, 850, 1700) * 3.2, rise(k, 1050, 2000) * 1.3, rise(k, 1400, 2800) * 0.5]
const round = (x, z) => { if (w.radius_m > 5000) return 0; const dx = x - span / 2, dz = z - span / 2, R = w.radius_m * w.radius_m; return w.radius_m - Math.sqrt(Math.max(1, R - Math.min(dx * dx + dz * dz, R * 0.98))) }
// Ever finer ground around what the camera sees first.
const levels = []
const level = (g) => {
  const H = new Float64Array(n * n), T = new Float32Array(n * n * 6), L = new Float64Array(n * n).fill(-Infinity), W = new Float32Array(n * n * 6), under = levels.at(-1)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = g.x0 + i * g.cell, z = g.z0 + j * g.cell, p = place(g, x, z), k = j * n + i
    let h = p.height, c = cover(g, p, x, z, detail),  bump = 0.07 + 0.3 * clamp(1 - p.soil * 2) + 0.12 * p.fresh
    if (p.frozen > 0.4) bump *= 0.4
    h += ripples(g, p, x, z, detail) - round(x, z)
    if (g.cell < 1) bump *= 0.55
    if (under) { const e = Math.min(i, j, n - 1 - i, n - 1 - j) / n; if (e < 0.08) h = mix(heightAt(x, z, levels.length - 1), h, rise(e, 0.006, 0.08)) }
    H[k] = h; T.set([...c, 0, 1, bump], k * 6)
  }
  // Liquid is a sheet of its own, so the ground itself draws the shore.
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i; let s = g.pool[k] > g.rock[k] + g.loose[k] ? g.pool[k] : -Infinity; const wet = s > -Infinity
    if (!wet) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const q = Math.min(n - 1, Math.max(0, j + b)) * n + Math.min(n - 1, Math.max(0, i + a)); if (g.pool[q] > g.rock[q] + g.loose[q]) s = Math.max(s, g.pool[q]) }
    if (s === -Infinity) continue
    const x = g.x0 + i * g.cell, z = g.z0 + j * g.cell, v = r.states.find((q) => q.runs > 0.02) ?? r.states[0], hot = place(g, x, z).kelvin
    L[k] = s - round(x, z)
    let c = v.liquid_tone.map((q, a) => mix(T[k * 6 + a] * 0.6, q, 1 - Math.exp(-Math.max(0, L[k] - H[k]) / 2.5))), kind = 2
    if (hot > 900) { kind = 3; const e = heat(hot + 40), crust = clamp(0.16 + 2.6 * Math.abs(fractal(detail, x / 90, 2, z / 90, 8, 0.62))); c = e.map((v) => clamp(v * (1 - rise(crust, 0.2, 0.5)) * 0.45 + 0.02)) }
    W.set([...c, kind, 0, 0], k * 6)
  }
  levels.push({ g, H, T, L, W })
}
const heightAt = (x, z, l = levels.length - 1) => {
  for (; l > 0; l--) { const { g } = levels[l]; if (x >= g.x0 && z >= g.z0 && x < g.x0 + (n - 1) * g.cell && z < g.z0 + (n - 1) * g.cell) break }
  const { g, H } = levels[l], u = clamp((x - g.x0) / g.cell, 0, n - 1.001), v = clamp((z - g.z0) / g.cell, 0, n - 1.001), i = Math.floor(u), j = Math.floor(v), k = j * n + i
  return mix(mix(H[k], H[k + 1], u - i), mix(H[k + n], H[k + n + 1], u - i), v - j)
}
const groundAt = (x, z) => { for (let l = levels.length - 1; l > 0; l--) { const { g } = levels[l]; if (x >= g.x0 && z >= g.z0 && x < g.x0 + (n - 1) * g.cell && z < g.z0 + (n - 1) * g.cell) return levels[l] } return levels[0] }
level(ground)
let g = ground
for (const by of zooms) {
  t = performance.now()
  if (mode === 'stand' && g !== ground && g.coarse === ground.cell && !process.argv[4]) {
    // Step to where stones lie on fairly level ground, and look into the open.
    let best = -1e9
    for (let j = 60; j < n - 60; j += 4) for (let i = 60; i < n - 60; i += 4) {
      const x = g.x0 + i * g.cell, z = g.z0 + j * g.cell, p = place(g, x, z); if (p.pool > 0) continue
      const s = litter(g, p, x, z, detail).share, score = -4 * Math.abs(s - 0.16) - 5 * p.slope - 0.2 * Math.hypot(i / n - 0.5, j / n - 0.5); if (score > best) { best = score; ex = x; ez = z }
    }
    let least = 1e9
    for (let a = 0; a < 16; a++) {
      const d = [Math.sin(a * 0.3927), -Math.cos(a * 0.3927)]; let near = -1, far = -1; const y = heightAt(ex, ez) + above
      for (let q = 1; q < 40; q++) { const s = q * q * 0.006 * n * g.cell, e = (heightAt(clamp(ex + d[0] * s, 0, span), clamp(ez + d[1] * s, 0, span)) - y) / s; if (s < 250) near = Math.max(near, e); else far = Math.max(far, e) }
      const score = Math.max(0, near + 0.01) * 6 + Math.abs(far - 0.12) + 0.25 * Math.max(0, -(d[0] * w.light.sun[0] + d[1] * w.light.sun[2]) - 0.6)
      if (score < least) { least = score; dir = d }
    }
    console.log(`  stands at ${(ex / span).toFixed(4)},${(ez / span).toFixed(4)}`)
  }
  const c = g.cell / by, ahead = mode === 'far' ? (g === ground ? 0.32 * span : (0.9 * above) / down) : 0.42 * n * c
  g = refine(g, clamp(ex + dir[0] * ahead - (n * c) / 2, 0, span - n * c), clamp(ez + dir[1] * ahead - (n * c) / 2, 0, span - n * c), n, c).ground
  level(g)
  console.log(`  closer: cells of ${c.toPrecision(2)} m that remember ${g.age.toPrecision(2)} million years, ${seconds(t)}`)
}
levels.forEach(({ g, H, T, L, W }, l) => {
  const positions = new Float32Array(n * n * 3), normals = new Float32Array(n * n * 3), indices = [], wet = [], sheet = new Float32Array(n * n * 3), inner = levels[l + 1]?.g
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, x = g.x0 + i * g.cell, z = g.z0 + j * g.cell
    const a = H[j * n + Math.max(0, i - 1)] - H[j * n + Math.min(n - 1, i + 1)], b = H[Math.max(0, j - 1) * n + i] - H[Math.min(n - 1, j + 1) * n + i], s = Math.hypot(a, 2 * g.cell, b)
    sheet.set([x - ex, L[k], z - ez], k * 3); positions.set([x - ex, H[k], z - ez], k * 3); normals.set([a / s, (2 * g.cell) / s, b / s], k * 3)
    if (i === n - 1 || j === n - 1) continue
    if (inner && x > inner.x0 + inner.cell && z > inner.z0 + inner.cell && x + g.cell < inner.x0 + (n - 2) * inner.cell && z + g.cell < inner.z0 + (n - 2) * inner.cell) continue
    indices.push(k, k + n, k + 1, k + 1, k + n, k + n + 1)
    if (Math.min(L[k], L[k + 1], L[k + n], L[k + n + 1]) > -Infinity) wet.push(k, k + n, k + 1, k + 1, k + n, k + n + 1)
  }
  scene.add({ positions, normals, indices }, (i) => T.subarray(i * 6, i * 6 + 6))
  if (!wet.length) return
  // Only the corners that are used, or empty ones would reach to infinity.
  const own = new Map(), sp = [], sn = [], at_ = []
  const ix = wet.map((k) => { let q = own.get(k); if (q === undefined) { own.set(k, (q = at_.length)); at_.push(k); sp.push(sheet[k * 3], sheet[k * 3 + 1], sheet[k * 3 + 2]); sn.push(0, 1, 0) } return q })
  scene.add({ positions: sp, normals: sn, indices: ix }, (i) => W.subarray(at_[i] * 6, at_[i] * 6 + 6))
})
const eye = heightAt(ex, ez) + above
// Things that stand or lie on the ground, as far as they can be made out.
const wedge = (reach, step, id, each) => {
  const k = child(ground.key, id), half = Math.tan(fov * 0.5) * 1.9
  for (let b = Math.floor((ez - reach) / step); b <= (ez + reach) / step; b++) for (let a = Math.floor((ex - reach) / step); a <= (ex + reach) / step; a++) {
    const q = at(k, a, b), x = (a + draw(q, 0)) * step, z = (b + draw(q, 1)) * step
    const along = (x - ex) * dir[0] + (z - ez) * dir[1], side = Math.abs((x - ex) * dir[1] - (z - ez) * dir[0]), far = Math.hypot(x - ex, z - ez)
    if (far > reach || along < -step || side > along * half + step * 3 + 2 || x < 0 || z < 0 || x > span || z > span) continue
    each(q, x, z, far)
  }
}
let stones = 0, trees = 0
const faces = []; { const m = 4; for (const [nx, u, v] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]]) faces.push([nx, u, v]); faces.m = m }
const lay = (q, x, z, size, lies, tone, m) => {
  const b = block(q[0], lies.rock.bedded * 0.8, lies.travel), positions = [], normals = [], indices = [], s = size / 2, y0 = Math.min(heightAt(x, z), heightAt(x + 0.6 * s, z), heightAt(x - 0.6 * s, z), heightAt(x, z + 0.6 * s), heightAt(x, z - 0.6 * s)) + s * (0.42 - 0.75 * draw(q, 7)), turn = 6.2832 * draw(q, 6), C = Math.cos(turn), S = Math.sin(turn)
  const reach = (d) => hull(b.planes, d, b.worn) * s * (1 + 0.11 * fractal(q, d[0] * 2.1, d[1] * 2.1, d[2] * 2.1, 4, 0.6))
  for (const [nx, u, v] of faces) {
    const first = positions.length / 3
    for (let j = 0; j <= m; j++) for (let i = 0; i <= m; i++) {
      const f = (i / m) * 2 - 1, e = (j / m) * 2 - 1, d = [0, 1, 2].map((k) => nx[k] + u[k] * f + v[k] * e), l = Math.hypot(...d), o = d.map((c) => c / l), R = reach(o)
      positions.push(x - ex + (o[0] * C + o[2] * S) * R, y0 + o[1] * R, z - ez + (o[2] * C - o[0] * S) * R); normals.push(0, 0, 0)
      if (i && j) { const k = first + j * (m + 1) + i; indices.push(k, k - 1, k - m - 1, k - 1, k - m - 2, k - m - 1) }
    }
  }
  for (let i = 0; i < indices.length; i += 3) {
    const [a, c, d] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3], e = [0, 1, 2].map((k) => positions[c + k] - positions[a + k]), f = [0, 1, 2].map((k) => positions[d + k] - positions[a + k])
    let N = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]
    const o = [positions[a] - x + ex, positions[a + 1] - y0, positions[a + 2] - z + ez]; if (N[0] * o[0] + N[1] * o[1] + N[2] * o[2] < 0) N = N.map((v) => -v)
    for (const p of [a, c, d]) for (let k = 0; k < 3; k++) normals[p + k] += N[k]
  }
  for (let i = 0; i < normals.length; i += 3) { const l = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1; for (let k = 0; k < 3; k++) normals[i + k] /= l }
  // Dust lies on what faces up, more so near the ground.
  scene.add({ positions, normals, indices }, (i) => { const up = rise(normals[i * 3 + 1], 0.55, 1) * 0.45, low = 1 - rise(positions[i * 3 + 1] - y0, -0.4 * s, 0.35 * s); return [0, 1, 2].map((k) => mix(tone.rock[k], tone.dust[k], clamp(Math.max(up * tone.dusty, low * 0.5)))).concat(0, 1, 0.5) })
  stones++
}
{
  // Broken rock covers about as much ground in each doubling of size, up to
  // the distance between cracks, where it falls off (Golombek and Rapp 1997).
  const q_ = (k) => 1.79 + 0.152 / Math.max(k, 0.01)
  const least = Math.max(0.012, above * 0.007)
  for (let d = Math.max(least, 0.02); d < (w.radius_m < 5000 ? 60 : 9); d *= 1.45) {
    const reach = Math.min(d / 0.0048, span * 0.7, 2500), step = d * 2.1
    if (reach < above * 0.7) continue
    wedge(reach, step, 300 + Math.round(log2(d) * 8), (q, x, z, far) => {
      const size = d * mix(1, 1.45, draw(q, 3)), luck = (draw(q, 2) * 0.785 * size * size) / (step * step)
      if (luck > 0.12) return
      const { g } = groundAt(x, z), p = place(g, x, z); if (p.pool > 0) return
      const l = litter(g, p, x, z, detail), D = d / (l.largest / 1.6)
      if (luck > l.share * 0.16 * Math.exp(-q_(l.share) * D)) return
      const own = 1 + 0.35 * (draw(q, 8) - 0.5), m = size / Math.max(far, above) > 0.12 ? 14 : size / Math.max(far, above) > 0.035 ? 7 : 3
      const rock = [0, 1, 2].map((c) => mix(l.rock.tone[c], l.rock.skin[c], clamp(r.skin * (1 - 0.6 * p.fresh) + 0.25 * draw(q, 9) + (w.air.pressure_pa < 100 ? 0.45 * (1 - p.fresh) : 0))) * own)
      lay(q, x, z, size, l, { rock, dust: mineral(g, p, x, z, detail), dusty: w.air.pressure_pa < 100 ? 0.7 : 0.35 + r.haze }, m)
    })
  }
}
if (w.life) {
  const reach = Math.min(span, above < 100 ? 1400 : above * 5), step = above < 100 ? 6.5 : Math.max(9, above / 75)
  wedge(reach, step, 401, (q, x, z, far) => {
    const { g } = groundAt(x, z), p = place(g, x, z), { wood } = plants(g, p, x, z, detail)
    if (draw(q, 2) > wood * 0.95 * (1 - rise(far, reach * 0.3, reach)) || far < 6) return
    const tall = mix(5, 21, wood) * mix(0.55, 1.15, draw(q, 3)) * (step > 9 ? Math.min(1.6, step / 9) : 1), cold = 1 - rise(p.kelvin + 6 * (draw(q, 4) - 0.5), 280, 287), y = heightAt(x, z), sides = far < 250 ? 9 : 5, tiers = cold > 0.5 ? (far < 250 ? 6 : 3) : (far < 250 ? 6 : 3)
    const positions = [], normals = [], indices = []
    for (let a = 0; a <= tiers; a++) for (let s = 0; s < sides; s++) {
      const u = a / tiers, th = (s / sides) * 6.2832 + a * 0.7, jag = 0.75 + 0.5 * draw(at(q, a, s), 0)
      const R = tall * jag * (cold > 0.5 ? 0.17 * (1 - u) * (1 + 0.2 * (a & 1)) + 0.004 : 0.3 * Math.sqrt(Math.max(0.01, 1 - (2 * u - 1) * (2 * u - 1))))
      positions.push(x - ex + R * Math.cos(th), y + tall * mix(cold > 0.5 ? 0.08 : 0.2, 1, u), z - ez + R * Math.sin(th))
      const nl = Math.hypot(1, 0.45 + (cold > 0.5 ? 0 : 2 * u - 0.8)); normals.push(Math.cos(th) / nl, (0.45 + (cold > 0.5 ? 0 : 2 * u - 0.8)) / nl, Math.sin(th) / nl)
      if (a) { const k = a * sides + s, o = a * sides + ((s + 1) % sides); indices.push(k, k - sides, o, o, k - sides, o - sides) }
    }
    const v = 0.7 + 0.6 * draw(q, 5), snow = p.frozen * 0.7
    scene.add({ positions, normals, indices }, () => [mix(mix(0.05, 0.02, cold) * v, 0.7, snow), mix(mix(0.075, 0.034, cold) * v, 0.72, snow), mix(0.018 * v, 0.75, snow), 0, 1, 0.6])
    trees++
  })
}
console.log(`  ${stones} stones, ${trees} trees`)
const air = w.air.pressure_pa > 10, s = w.light.sky, warm = w.light.star_k < 5000 ? [1.15, 0.92, 0.7] : [1.05, 1, 0.92]
const dim = air ? 1 / (1 + w.air.density_kg_m3 * 0.35) : 1.3
scene.write(fileURLToPath(new URL(`../../target/genesis/${name}-${mode}.bin`, import.meta.url)), {
  width: 960, height: 540, eye: [0, eye, 0], look: [dir[0] * 100, eye - down * 100, dir[1] * 100], fov: fov * 0.66, sun: w.light.sun, beam: warm.map((v) => v * 3.4 * dim),
  zenith: air ? s.map((v) => v * (w.air.pressure_pa < 5000 ? 0.35 : 0.8)) : [0.0008, 0.0008, 0.001], horizon: air ? s.map((v) => mix(v, 0.6, 0.45) * 1.1) : [0.001, 0.001, 0.001],
  haze: air ? (3e-6 * w.air.density_kg_m3 + 1.6e-5 * r.haze + 6e-6) * 1.5 : 0, hazeTop: air ? ((9000 * 9.8) / w.gravity_m_s2) * 0.6 : 3000, exposure: name === 'asteroid' ? 3.2 : air ? 1.05 : 1.5,
})
}
