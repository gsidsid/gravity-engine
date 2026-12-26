// node lineup.mjs plants|leaves|flora OUT : specimens side by side.
import { fileURLToPath } from 'node:url'
import { Scene } from './scene.mjs'
const G = new URL('../../apps/web/src/sandbox/genesis/', import.meta.url).href
const { root, child, mix, draw } = await import(G + 'exact.ts')
const { founders } = await import(G + 'founders.ts')
const { flora, individual, limits } = await import(G + 'genome.ts')
const { grow, skin, near, palette } = await import(G + 'grow.ts')
const { worlds } = await import(G + 'testworlds.ts')
export function tint(g, key, along) {
  const c = palette(g, key), at = new Map()
  if (along) for (let i = 0; i < along.length; i += 2) at.set(along[i], along[i + 1])
  return (part, i) => {
    const kind = part[i * 4], tone = part[i * 4 + 1], age = part[i * 4 + 2]
    if (kind === 1) { const a = Math.min(1, age * 1.2); return [...c.leaf.map((v, k) => mix(v, c.old[k], a * a) * tone), 1, 0.75 - 0.3 * g.gloss, 0.06, at.get(i), at.has(i) ? part[i * 4 + 3] : undefined] }
    if (kind === 2) return [...c.leaf.map((v) => v * tone * 1.3), 0, 0.6, 0.1]
    if (kind === 3) return [...c.petal.map((v) => v * tone), 1, 0.9, 0]
    if (kind === 4) return [0.5, 0.42, 0.28, 0, 0.8, 0]
    return [...c.bark.map((v) => v * tone), 0, 1, 0.5]
  }
}
if (process.argv[1].endsWith('lineup.mjs')) {
const mode = process.argv[2]
const w = worlds.temperate, key = root(w.seed)
const all = flora(key, founders, Object.keys(founders))
const scene = new Scene()
const setting = (k) => ({ toLight: [0.2, 0.95, 0.24], light: 0.9, wind: [0.6, 0, 0.2], gravity: 9.81, age: 0.6, vigour: 0.8 })
const put = (mesh, g, k, x, y, z, s) => {
  for (let i = 0; i < mesh.positions.length; i += 3) { mesh.positions[i] = mesh.positions[i] * s + x; mesh.positions[i + 1] = mesh.positions[i + 1] * s + y; mesh.positions[i + 2] = mesh.positions[i + 2] * s + z }
  const f = tint(g, k, mesh.along); scene.add(mesh, (i) => f(mesh.part, i))
}
let cols = 6, rows = 3, W = 1.25, H = 1.4, t0 = performance.now(), tris = 0
if (mode === 'plants') {
  // One species per row, each specimen scaled to the same height.
  cols = 6; const pick = (process.argv[4] ?? 'conifer 1.1,broadleaf 1.1').split(',')
  rows = pick.length
  pick.forEach((id, r) => { const s = all.find((q) => q.id === id); for (let c = 0; c < cols; c++) {
    const k = child(child(key, 900 + c), r), g = individual(s, k, c * 40, r * 400), h = limits(g, w) * mix(0.75, 1.05, draw(k, 5))
    const p = grow(g, k, setting(k), h, 9, h > 3 ? (g.slim < 0.06 ? 0.001 : 0.5) : 1), m = skin(p, { sides: 5, rows: h > 3 ? 2 : 8, wide: 1, bark: true, twigs: true })
    tris += m.indices.length / 3; put(m, g, k, (c - (cols - 1) / 2) * W * 0.8, (rows - 1 - r) * H, 0, 1.15 / Math.max(h, p.radius * 2.2)) } })
} else if (mode === 'flora') {
  cols = 8; const pick = all.filter((s) => (process.argv[4] ?? 'conifer,broadleaf,shrub').split(',').includes(s.founder))
  rows = Math.ceil(pick.length / cols)
  pick.forEach((s, i) => { const k = child(s.key, 77), g = individual(s, k, i * 50, 0), h = limits(g, w), p = grow(g, k, setting(k), h, 9, h > 3 ? (g.slim < 0.06 ? 0.001 : 0.25) : 1), m = skin(p, { sides: 5, rows: h > 3 ? 2 : 8, wide: 1, bark: true, twigs: true })
    tris += m.indices.length / 3; put(m, g, k, ((i % cols) - (cols - 1) / 2) * W * 0.8, (rows - 1 - Math.floor(i / cols)) * H, 0, 1.1 / Math.max(h, p.radius * 2.2)) })
} else {
  const { blade, lay } = await import(G + 'leaf.ts')
  cols = 14; const pick = (process.argv[4] ?? 'broadleaf 1.1,broadleaf 2.2,broadleaf 3.3,herb 1.1,shrub 2.1,fern 2.2').split(',')
  rows = pick.length; W = 0.72; H = 1.05
  pick.forEach((id, r) => { const s = all.find((q) => q.id === id); for (let c = 0; c < cols; c++) {
    const k = child(child(key, 500 + c), r), g = individual(s, k, 0, 0)
    const age = draw(k, 1) ** 2.5 * 0.9

    const one = skin({ axes: [], leaves: [{ at: [0, 0, 0], along: [0, 1, 0], face: [0, 0, 1], length: 0.86, key: k, age, sun: draw(k, 2), kind: 'leaf' }], height: 1, radius: 1, genome: { ...g, curl: g.curl * 0.5 } }, { sides: 3, rows: 90, wide: 3, bark: false })
    put(one, g, k, (c - (cols - 1) / 2) * W * 0.8, (rows - 1 - r) * H - 0.45, 0, 1) } })
}
console.log(mode, 'grown in', (performance.now() - t0).toFixed(0), 'ms', tris, 'tris', all.length, 'species')
// Back wall
const X = 60, wall = { positions: [-X, -X, -0.9, X, -X, -0.9, X, X, -0.9, -X, X, -0.9], normals: Array(4).fill([0, 0, 1]).flat(), indices: [0, 1, 2, 0, 2, 3] }
scene.add(wall, () => [0.62, 0.62, 0.6, 0, 1, 0])
const cy = ((rows - 1) * H) / 2 + (mode === 'leaves' ? 0 : 0.55), wide = cols * W * 0.8 + 0.3, high = rows * H + 0.1, width = 1400, height = Math.round((width * high) / wide), D = 16
scene.write(fileURLToPath(new URL(`../../target/genesis/${process.argv[3]}.bin`, import.meta.url)), { width, height, eye: [0, cy, D], look: [0, cy, 0], fov: 2 * Math.atan(high / 2 / D), sun: [-0.45, 0.6, 0.75], beam: [3, 2.85, 2.6], zenith: [0.5, 0.58, 0.7], horizon: [0.62, 0.64, 0.66], exposure: 0.95, sunSize: 0.05 })
}
