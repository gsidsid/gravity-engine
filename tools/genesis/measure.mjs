// node measure.mjs [n]: variety of what is drawn, old generator against new.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
const S = new URL('../../apps/web/src/sandbox/', import.meta.url), G = S.href + 'genesis/'
const { root, child, at, draw, mix, fractal } = await import(G + 'exact.ts')
const { founders } = await import(G + 'founders.ts'), { flora, individual, limits } = await import(G + 'genome.ts')
const { grow, skin } = await import(G + 'grow.ts'), { outline, variety, tiling, apart } = await import(G + 'variety.ts')
const { stone, shape, bedrock } = await import(G + 'stone.ts'), rocks = await import(G + 'rocks.ts'), { worlds } = await import(G + 'testworlds.ts')
const { blade, edge } = await import(G + 'leaf.ts')
const n = Number(process.argv[2] ?? 12), w = worlds.temperate, key = root(w.seed)
const show = (name, v) => console.log(name.padEnd(22), `${v.count} things, ${v.repeats} repeats, nearest ${v.nearest.map((x) => x.toFixed(3)).join(' / ')}, within ${v.within.toFixed(3)}, between ${v.between.toFixed(3)}, kin ${(v.kin * 100).toFixed(0)}%`)
// Old trees: the engine draws one shape per species, turned and scaled.
if (existsSync(new URL('light/trees.ts', S))) {
const src = readFileSync(new URL('light/trees.ts', S), 'utf8')
const cut = src.slice(src.indexOf('type P ='), src.indexOf('export const portrait'))
const tmp = new URL('../../target/genesis/old-trees.ts', import.meta.url); writeFileSync(tmp, cut)
const old = await import(tmp.href), before = []
for (let s = 0; s < 3; s++) { const m = old.grow(s); for (let i = 0; i < n; i++) { const a = draw(at(key, s, i), 1) * 6.283, C = Math.cos(a), D = Math.sin(a), p = m.positions.slice(); for (let q = 0; q < p.length; q += 3) { const [x, z] = [p[q], p[q + 2]]; p[q] = C * x + D * z; p[q + 2] = C * z - D * x } before.push({ kind: String(s), form: outline(p) }) } }
show('trees, before', variety(before, 0.12))
}
const all = flora(key, founders, Object.keys(founders)), pick = ['conifer 1.1', 'conifer 2.2', 'broadleaf 1.1', 'broadleaf 2.3'], after = []
let t = performance.now()
for (const id of pick) { const s = all.find((q) => q.id === id); for (let i = 0; i < n; i++) { const k = at(child(key, 900), i, id.length + id.charCodeAt(id.length - 1) * 7), g = individual(s, k, i * 9, 0), h = limits(g, w) * mix(0.75, 1.05, draw(k, 5))
  const p = grow(g, k, { toLight: [0.2, 0.95, 0.24], light: 0.9, wind: [0.6, 0, 0.2], gravity: 9.81, age: 0.6, vigour: 0.8 }, h, 9, g.slim < 0.06 ? 0.0004 : 0.05)
  const pts = []; for (const a of p.axes) for (const q of a.points) pts.push(...q); after.push({ kind: id, form: outline(pts) }) } }
show('trees, now', variety(after, 0.12)); console.log(`  ${((performance.now() - t) / after.length).toFixed(0)} ms a tree`)
const st = []; for (const [r, name] of ['granite', 'sandstone', 'basalt'].entries()) { const b = bedrock(key, rocks[name], 0.1, r * 900, 0); for (let i = 0; i < 40; i++) { const k = at(key, 60 + r, i); st.push({ kind: name, form: outline(shape(stone(b, k, 0.8, 0.1 + draw(k, 9), 4), 9).positions, 8, 12) }) } }
show('stones, now', variety(st, 0.05))
const lv = []; for (const id of ['broadleaf 1.1', 'broadleaf 2.2', 'broadleaf 3.3', 'herb 1.1', 'shrub 2.1']) { const s = all.find((q) => q.id === id); for (let i = 0; i < 80; i++) { const k = at(s.key, 5, i), g = individual(s, k, 0, 0), b = blade(g, k, 0.1, draw(k, 2)); const f = []; for (let q = 1; q < 40; q++) f.push(edge(b, q / 40, 1), edge(b, q / 40, -1)); lv.push({ kind: id, form: f }) } }
show('leaves, now', variety(lv, 0.005))
const far = [64, 128, 256, 512, 1024, 4096, 65536].flatMap((d) => [[d, 0, 0], [0, 0, d], [d, 0, d]])
console.log('ground agreement with a shifted copy:', tiling((x, z) => fractal(child(key, 41), x / 6, 0, z / 6, 5), far).toFixed(3), '(tiled picture:', tiling((x, z) => fractal(child(key, 41), (x % 64) / 6, 0, (z % 64) / 6, 5), far).toFixed(3) + ')')
