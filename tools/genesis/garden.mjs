// Plants beside each other, as an offline picture. No list of plants lives here.
//   node garden.mjs OUT plants FAMILY[,FAMILY 2.3...]|all [COLUMNS] [SEED] [ZOOM]   each scaled to its cell
//   node garden.mjs OUT leaves FAMILY,...          five leaves of each
//   node garden.mjs OUT bark FAMILY,... [METRES]   one stem each, cut out a millimetre fine
//   node garden.mjs OUT dead FAMILY YEARS,YEARS... [KELVIN] [MOIST]   the same tree as it falls apart
// Then: target/genesis/trace target/genesis/OUT.bin target/genesis/OUT.png 40
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { Scene } from './scene.mjs'
const G = new URL('../../apps/web/src/sandbox/genesis/', import.meta.url).href
const { root, child } = await import(G + 'exact.ts'), { founders } = await import(G + 'founders.ts')
const { flora, individual, limits } = await import(G + 'genome.ts'), { grow, skin, palette } = await import(G + 'grow.ts')
const { decay } = await import(G + 'decay.ts'), { worlds } = await import(G + 'testworlds.ts')
const [, , name, mode, list, ...rest] = process.argv
const home = { lantern: { ...worlds.cliffs, gravity_m_s2: 3 }, methanereed: worlds.titan }
const key = root(4101), all = flora(key, founders, Object.keys(founders))
const find = (id) => all.find((s) => s.id === (id.includes(' ') ? id : id + ' 1.1')) ?? (() => { throw Error('no species ' + id) })()
export const paint = (g, k, mesh) => {
  const c = palette(g, k), at = new Map(), m = mesh.part, mix = (a, b, t) => a.map((v, q) => v + (b[q] - v) * t)
  for (let i = 0; i < (mesh.along?.length ?? 0); i += 2) at.set(mesh.along[i], mesh.along[i + 1])
  return (i) => {
    const [kind, tone, a, b] = [m[i * 4], m[i * 4 + 1], m[i * 4 + 2], m[i * 4 + 3]], by = (v, ...o) => [...v.map((x) => x * tone), ...o]
    if (kind === 1) { const o = Math.min(1, a * 1.2); return [...by(a > 0.97 ? c.dead : mix(c.leaf, c.old, o * o)), 1, 0.75 - 0.3 * g.gloss, 0.04, at.get(i), at.has(i) ? b : undefined] }
    if (kind === 2) return by(c.leaf.map((v) => v * 1.15), 0, 0.6, 0.05)
    if (kind === 3) return by(c.petal, 1, 0.9, 0)
    if (kind === 4) return by(c.spine, 0, 0.6, 0)
    if (kind === 5) return by(c.seed, 0, 1, 0.1)
    if (kind === 6) return by(c.middle, 0, 1, 0.3)
    if (kind === 7) return by(c.wood, 0, 1, 0.25)
    if (kind === 8) return by(c.wool, 0, 1, 0.1)
    return by(mix(c.bark, c.inner, a), 0, 1, 0.25)
  }
}
const scene = new Scene(), cells = []
const setting = (w) => ({ toLight: [0.2, 0.95, 0.24], light: 0.9, wind: [0.5, 0, 0.2], gravity: w.gravity_m_s2, age: 0.6, vigour: 0.8 })
function make(s, seed, detail, x = 0, death) {
  const k = child(s.key, 77 + seed), w = home[s.founder] ?? worlds.temperate, g = individual(s, k, 50 + x, 0), h = limits(g, w)
  let t = performance.now(), keep = 1, p = grow(g, k, setting(w), h)
  const ms = performance.now() - t
  if (p.leaves.length > 40000) p = grow(g, k, setting(w), h, 9, (keep = 40000 / p.leaves.length))
  if (death) p = decay(p, k, death)
  const big = p.leaves.length > 6000 && !(g.leaflets >= 2 && p.leaves.length < 400)
  const m = skin(p, detail ?? { sides: 9, rows: big ? 3 : g.leaflets > 1 ? 6 : 12, wide: big ? 1 : 3, bark: true, twigs: h > 5 && g.orders >= 2.5 })
  console.log(s.id.padEnd(18), h.toFixed(2).padStart(6), 'm', String(p.axes.length).padStart(6), 'axes', String(p.leaves.length).padStart(6), 'leaves', ms.toFixed(1).padStart(6), 'ms', String(m.indices.length / 3).padStart(8), 'triangles', keep < 1 ? `(1 in ${(1 / keep).toFixed(0)} leaves)` : '')
  return { g, k, m }
}
function put({ g, k, m }, zoom = 1, box) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], P = m.positions
  for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]) }
  if (box) for (let q = 0; q < 3; q++) { lo[q] = box[0][q]; hi[q] = box[1][q] }
  cells.push({ g, k, m, lo, hi, zoom })
}
let cols = 6, W = 1, H = 1
const names = list === 'all' ? Object.keys(founders) : list.split(',')
if (mode === 'plants') { const n = +(rest[0] ?? 6), many = names.length === 1 ? n : 1; cols = n; for (const id of names) for (let i = 0; i < many; i++) put(make(find(id), i + +(rest[1] ?? 0), undefined, i * 40), +(rest[2] ?? 1)) }
else if (mode === 'leaves') { cols = 5 * Math.max(1, Math.round(Math.sqrt(names.length / 5))); for (const id of names) for (let i = 0; i < 5; i++) { const s = find(id), k = child(s.key, 500 + i), g = individual(s, k, 0, 0)
  const m = skin({ axes: [], leaves: [{ at: [0, 0, 0], along: [0, 1, 0], face: [0, 0, 1], length: 1, key: k, age: i === 4 ? 0.85 : 0.08 * i, sun: 0.3 + 0.15 * i, kind: 'leaf', open: i === 0 && g.coil > 0.2 ? 0.35 : undefined }], height: 1, radius: 1, genome: { ...g, curl: g.curl * 0.4, weep: 0 } }, { sides: 9, rows: g.leaflets > 12 ? 14 : g.palm > 0.5 ? 24 : 80, wide: g.leaflets > 12 ? 1 : 12, bark: false })
  // A leaf on a central stalk lies flat, so look at it from above.
  if (g.shield > 0.12) for (const v of [m.positions, m.normals]) for (let q = 0; q < v.length; q += 3) [v[q + 1], v[q + 2]] = [-v[q + 2], v[q + 1]]
  put({ g, k, m }) } }
else if (mode === 'bark') { cols = names.length; H = 1.35; for (const id of names) { const s = find(id), k = child(s.key, 77), g = individual(s, k, 0, 0), r = +(rest[0] ?? 0.22), L = 1.35 * r * 2, pts = [0, 1, 2, 3].map((i) => [0, (L * i) / 3, 0])
  put({ g, k, m: skin({ axes: [{ order: 1, key: k, points: pts, radii: pts.map(() => r), vigour: 1, along: [0, 1, 0] }], leaves: [], height: 9, radius: 1, genome: g }, { sides: 9, rows: 9, wide: 1, bark: true, rind: r / 95 }) }, 1, [[-r, 0, -r], [r, L, r]]) } }
else if (mode === 'dead') { const years = list && rest[0].split(',').map(Number); cols = years.length; for (const y of years) put(make(find(list), 0, { sides: 12, rows: 6, wide: 2, bark: true, rind: 0.03 }, 0, y ? { years: y, kelvin: +(rest[1] ?? 283), moist: +(rest[2] ?? 0.6) } : undefined)) }
else throw Error('plants, leaves, bark or dead')
const rows = Math.ceil(cells.length / cols)
cells.forEach(({ g, k, m, lo, hi, zoom }, i) => {
  const s = (0.92 * Math.min(W / (hi[0] - lo[0]), H / (hi[1] - lo[1]), 1.6 / (hi[2] - lo[2]))) * zoom, cx = ((i % cols) - (cols - 1) / 2) * W * 1.04, cy = (rows - 1 - Math.floor(i / cols)) * H * 1.06, P = m.positions
  const mx = (lo[0] + hi[0]) / 2, mz = (lo[2] + hi[2]) / 2
  for (let q = 0; q < P.length; q += 3) { P[q] = (P[q] - mx) * s + cx; P[q + 1] = (P[q + 1] - lo[1]) * s + cy; P[q + 2] = (P[q + 2] - mz) * s }
  const f = paint(g, k, m); scene.add(m, f)
})
const X = 60, B = -1.1
scene.add({ positions: [-X, -X, B, X, -X, B, X, X, B, -X, X, B], normals: Array(4).fill([0, 0, 1]).flat(), indices: [0, 1, 2, 0, 2, 3] }, () => [0.5, 0.5, 0.48, 0, 1, 0])
const wide = cols * W * 1.04 + 0.04, high = rows * H * 1.06 + 0.04, width = 1500, height = Math.round((width * high) / wide), D = 22, cy = high / 2 - 0.05
mkdirSync(new URL('../../target/genesis/', import.meta.url), { recursive: true })
scene.write(fileURLToPath(new URL(`../../target/genesis/${name}.bin`, import.meta.url)), { width, height, eye: [0, cy + 1.2, D], look: [0, cy, 0], fov: 2 * Math.atan(high / 2 / D), sun: [-0.5, 0.62, 0.7], beam: [3, 2.85, 2.6], zenith: [0.5, 0.58, 0.7], horizon: [0.62, 0.64, 0.66], exposure: 0.95, sunSize: 0.05 })
