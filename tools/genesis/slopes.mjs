// node slopes.mjs WORLD [settled cell] [closer cell] [seeds]: slopes of a world,
// settled at one spacing and, if it is given, refined to a closer one in three
// windows. Prints degrees at 10, 50 and 90 % of the ground, seed by seed.
const G = new URL('../../apps/web/src/sandbox/genesis/', import.meta.url).href
const { worlds } = await import(G + 'testworlds.ts')
const { settle, refine } = await import(G + 'processes.ts')
const [name, cell = 210, closer = 0, seeds = 2] = process.argv.slice(2).map((v, i) => (i ? Number(v) : v))
const n = 192
const slopes = (g) => {
  const h = (i, j) => g.rock[j * n + i] + g.loose[j * n + i], all = []
  for (let j = 8; j < n - 8; j++) for (let i = 8; i < n - 8; i++) all.push(Math.hypot(h(i + 1, j) - h(i - 1, j), h(i, j + 1) - h(i, j - 1)) / 2 / g.cell)
  all.sort((a, b) => a - b)
  return [0.1, 0.5, 0.9].map((q) => (Math.atan(all[Math.floor(q * all.length)]) * 57.29578).toFixed(1)).join(' / ')
}
for (let s = 0; s < seeds; s++) {
  const { ground } = settle({ ...worlds[name], seed: worlds[name].seed + 1000 * s }, n, cell)
  console.log(name, `seed +${1000 * s}`, `settled at ${cell} m:`, slopes(ground))
  if (closer) for (const [x, z] of [[0.3, 0.3], [0.5, 0.6], [0.7, 0.4]]) {
    const span = n * cell, half = (n * closer) / 2
    console.log(`  refined to ${closer} m around ${x}, ${z}:`, slopes(refine(ground, x * span - half, z * span - half, n, closer).ground))
  }
}
