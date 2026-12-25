// node region.mjs WORLD [upsampling | only]: settle a region and write a scene of it.
import { fileURLToPath } from 'node:url'
import { Scene } from './scene.mjs'
const G = new URL('../../apps/web/src/sandbox/genesis/', import.meta.url).href
const { worlds } = await import(G + 'testworlds.ts')
const { settle } = await import(G + 'processes.ts')
const { place, mineral, condensed } = await import(G + 'matter.ts')
const { child, fractal, mix, rise, clamp } = await import(G + 'exact.ts')
// Only the camera is chosen per world, never anything about the ground.
const views = {
  temperate: { cell: 60, from: 1.02, to: 0.3, fov: 0.72, rise: 500 },
  moon: { cell: 70, from: 0.9, to: 0.3, fov: 0.85, rise: 900 },
  asteroid: { cell: 1.0, from: 1.12, to: 0.5, fov: 0.9, rise: 90 },
  mars: { cell: 70, from: 0.98, to: 0.4, fov: 0.75, rise: 800 },
  titan: { cell: 70, from: 0.98, to: 0.35, fov: 0.75, rise: 700 },
  cliffs: { cell: 60, from: 0.98, to: 0.45, fov: 0.85, rise: 1500 },
  rockrain: { cell: 50, from: 1.0, to: 0.4, fov: 0.75, rise: 600 },
}
const name = process.argv[2], w = worlds[name], view = views[name]
const n = 320, cell = view.cell, span = n * cell
const t = performance.now()
const { ground: g, active, times } = settle(w, n, cell, 12)
const r = g.regime
console.log(name, `settled in ${((performance.now() - t) / 1000).toFixed(1)}s`, 'active:', active.map((a) => `${a.name} ${a.rate.toPrecision(2)}`).join(', '))
console.log('  ms', Object.entries(times).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(' '))
console.log(`  wall ${r.wall_m.toPrecision(3)} m, smallest crater ${r.crater_m.toPrecision(2)} m, bowls to ${(r.bowl_m / 1000).toPrecision(2)} km, wind ${r.wind.toFixed(2)}, first dunes ${r.dune_m.toPrecision(2)} m, great ${r.great_dune_m.toPrecision(2)} m, fines ${r.fines.toFixed(2)}`)
if (process.argv[3] !== 'only') {
const up = Number(process.argv[3] ?? 3), m = (n - 1) * up + 1
const detail = child(g.key, 41)
const positions = new Float32Array(m * m * 3), normals = new Float32Array(m * m * 3), tones = new Float32Array(m * m * 6)
const H = new Float64Array(m * m)
const heat = (k) => [rise(k, 850, 1700) * 3.2, rise(k, 1050, 2000) * 1.3, rise(k, 1400, 2800) * 0.5]
for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
  const x = (i * cell) / up, z = (j * cell) / up, p = place(g, x, z), k = j * m + i
  const rough = mix(1, 0.12, clamp(rise(p.soil, 0.1, 1.5) * (1 - rise(p.slope, 0.6, 1)) + 0.7 * p.frozen))
  let h = p.height + cell * 0.22 * rough * fractal(detail, x / cell / 1.7, 0.3, z / cell / 1.7, 4)
  let c = mineral(g, p, x, z, detail), kind = 0
  if (p.frozen > 0) { const f = condensed(g, p), s = rise(p.frozen + 0.4 * fractal(detail, x / 23, 1, z / 23, 4), 0.3, 0.62); c = c.map((v, q) => mix(v, f[q], s)) }
  if (p.pool > 0.3) {
    const v = g.regime.states.find((q) => q.runs > 0.02) ?? g.regime.states[0]
    h = p.height + p.pool; c = v.liquid_tone; kind = 2
    if (p.kelvin > 900) { kind = 3; const e = heat(p.kelvin), crust = clamp(0.25 + 2.2 * Math.abs(fractal(detail, x / 420, 2, z / 420, 5))); c = e.map((v) => clamp(v * (1 - rise(crust, 0.3, 0.75)) * 0.5 + 0.02)) }
  }
  if (w.life && p.pool <= 0.3) {
    const grows = rise(p.kelvin, 273.5, 281) * rise(p.moist, 0.08, 0.35) * rise(p.soil, 0.02, 0.5) * (1 - rise(p.slope, 0.8, 1.5)) * (1 - p.frozen)
    const wood = grows * rise(p.kelvin, 276.5, 281) * rise(p.moist + 0.25 * fractal(detail, x / 700, 7, z / 700, 4), 0.3, 0.5)
    c = c.map((v, q) => mix(mix(v, [0.13, 0.17, 0.055][q], grows), [0.03, 0.05, 0.02][q], wood))
  }
  if (w.radius_m < 5000) { const dx = x - span / 2, dz = z - span / 2; h -= w.radius_m - Math.sqrt(Math.max(1, w.radius_m * w.radius_m - Math.min(dx * dx + dz * dz, w.radius_m * w.radius_m * 0.98))) }
  H[k] = h; positions.set([x, h, z], k * 3); tones.set([...c, kind, 1, kind >= 2 ? 0 : 0.35 * rough + 0.08], k * 6)
}
for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
  const k = j * m + i, d = cell / up
  const a = H[j * m + Math.max(0, i - 1)] - H[j * m + Math.min(m - 1, i + 1)], b = H[Math.max(0, j - 1) * m + i] - H[Math.min(m - 1, j + 1) * m + i]
  const l = Math.hypot(a, 2 * d, b); normals.set([a / l, (2 * d) / l, b / l], k * 3)
}
const indices = new Uint32Array((m - 1) * (m - 1) * 6); let q = 0
for (let j = 0; j < m - 1; j++) for (let i = 0; i < m - 1; i++) { const k = j * m + i; indices.set([k, k + m, k + 1, k + 1, k + m, k + m + 1], q); q += 6 }
const scene = new Scene()
scene.add({ positions, normals, indices }, (i) => tones.subarray(i * 6, i * 6 + 6))
const hAt = (x, z) => H[Math.min(m - 1, Math.max(0, Math.round((z / span) * (m - 1)))) * m + Math.min(m - 1, Math.max(0, Math.round((x / span) * (m - 1))))]
const E = [0.5 * span, 0, view.from * span], L = [0.5 * span, 0, view.to * span]
let highest = -1e9; for (let i = -6; i <= 6; i++) highest = Math.max(highest, hAt(E[0] + i * cell * 4, Math.min(span, E[2])))
E[1] = highest + view.rise; L[1] = hAt(L[0], L[2]) + view.rise * 0.1
const air = w.air.pressure_pa > 10, s = w.light.sky, warm = w.light.star_k < 5000 ? [1.15, 0.92, 0.7] : [1.05, 1, 0.92]
const dim = air ? 1 / (1 + w.air.density_kg_m3 * 0.35) : 1.3
scene.write(fileURLToPath(new URL(`../../target/genesis/${name}.bin`, import.meta.url)), {
  width: 960, height: 540, eye: E, look: L, fov: view.fov, sun: w.light.sun, beam: warm.map((v) => v * 3.4 * dim),
  zenith: air ? s.map((v) => v * (w.air.pressure_pa < 5000 ? 0.35 : 0.8)) : [0.0008, 0.0008, 0.001], horizon: air ? s.map((v) => mix(v, 0.6, 0.45) * 1.1) : [0.001, 0.001, 0.001],
  haze: air ? (3e-6 * w.air.density_kg_m3 + 1.6e-5 * r.haze + 6e-6) * 1.5 : 0, hazeTop: air ? ((9000 * 9.8) / w.gravity_m_s2) * 0.6 : 3000, exposure: w.light.flux_w_m2 && name === 'asteroid' ? 3.2 : air ? 1.05 : 1.5,
})
}
