import { fileURLToPath } from 'node:url'
import { Scene } from './scene.mjs'
const G = new URL('../../apps/web/src/sandbox/genesis/', import.meta.url).href
const { root, child, at, mix, draw, fractal, heading } = await import(G + 'exact.ts')
const { stone, shape, skinOf, bedrock } = await import(G + 'stone.ts')
const rocks = await import(G + 'rocks.ts')
const rows = [['granite', 0.05, 3], ['granite', 2.5, 5], ['limestone', 0.35, 4], ['sandstone', 0.3, 3], ['shale', 0.12, 2], ['basalt', 0.1, 6], ['anorthosite', 0.15, 7]]
const cols = 9, key = root(4101), scene = new Scene(); let t0 = performance.now(), most = 0
rows.forEach(([name, travel, falls], r) => { const b = bedrock(key, rocks[name], 0.1, r * 800, 0)
  for (let c = 0; c < cols; c++) { const k = at(key, r + 50, c), s = stone(b, k, 0.8, travel * mix(0.6, 1.6, draw(k, 90)), falls), m = shape(s, 34)
    const lunar = name === 'anorthosite'
    const spin = draw(k, 91) * 6.28, C = Math.cos(spin), S = Math.sin(spin), tones = []
    for (let i = 0; i < m.positions.length; i += 3) tones.push(skinOf(s, m.positions.slice(i, i + 3), m.normals.slice(i, i + 3), { skin: lunar ? 0.1 : 0.7, moist: 0.4, life: lunar ? 0 : 0.7 }))
    let low = 1e9
    for (const a of [m.positions, m.normals]) for (let i = 0; i < a.length; i += 3) { const [x, y, z] = [a[i], a[i + 1], a[i + 2]]; a[i] = C * x + S * z; a[i + 2] = C * z - S * x; if (a === m.positions) low = Math.min(low, y) }
    for (let i = 0; i < m.positions.length; i += 3) { m.positions[i] += (c - 4) * 1.08; m.positions[i + 1] -= low + 0.05; m.positions[i + 2] += (r - 3) * 1.25 }
    scene.add(m, (i) => [...tones[i], 0, name === 'basalt' ? 0.6 : 0.9, 0.35]) } })
console.log('stones', (performance.now() - t0).toFixed(0), 'ms')
const N = 260, p = [], n = [], ix = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i / (N - 1) - 0.5) * 16, z = (j / (N - 1) - 0.5) * 16; p.push(x, 0.05 * fractal(key, x * 2, 0, z * 2, 5), z); n.push(0, 1, 0); if (i && j) { const k = j * N + i; ix.push(k, k - 1, k - N, k - 1, k - N - 1, k - N) } }
scene.add({ positions: p, normals: n, indices: ix }, (i) => { const f = 1 + 0.5 * fractal(key, p[i * 3] * 5, 3, p[i * 3 + 2] * 5, 4); return [0.23 * f, 0.2 * f, 0.165 * f, 0, 1, 0.6] })
scene.write(fileURLToPath(new URL('../../target/genesis/stones.bin', import.meta.url)), { width: 1200, height: 860, eye: [0, 6.6, 9.2], look: [0, 0, 0.35], fov: 0.62, sun: [-0.6, 0.55, 0.35], beam: [3.4, 3.15, 2.8], zenith: [0.3, 0.42, 0.62], horizon: [0.5, 0.55, 0.6], exposure: 1, sunSize: 0.03 })
