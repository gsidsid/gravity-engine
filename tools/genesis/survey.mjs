// node survey.mjs WORLD [n]: percentiles of what the processes left behind.
const G = new URL('../../apps/web/src/sandbox/genesis/', import.meta.url).href
const { worlds } = await import(G + 'testworlds.ts')
const { settle } = await import(G + 'processes.ts')
const { place } = await import(G + 'matter.ts')
const cells = { temperate: 60, lee: 250, moon: 70, asteroid: 1, mars: 70, titan: 70, cliffs: 60, rockrain: 50 }
const name = process.argv[2], n = Number(process.argv[3] ?? 192), cell = cells[name] * 1.5
const t = performance.now(), { ground: g, active, times } = settle(worlds[name], n, cell, 12), r = g.regime
console.log(`== ${name} ${((performance.now() - t) / 1000).toFixed(1)}s`, active.map((a) => `${a.name} ${a.rate.toPrecision(2)}`).join(', '))
console.log('   ms', Object.entries(times).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(' '), '| wall', r.wall_m.toPrecision(3), 'crater', r.crater_m.toPrecision(2), 'dune', r.dune_m.toPrecision(2), 'great', r.great_dune_m.toPrecision(2))
const got = {}
for (let j = 2; j < n - 2; j += 2) for (let i = 2; i < n - 2; i += 2) { const p = place(g, i * cell, j * cell); for (const k in p) (got[k] ??= []).push(p[k]) }
for (const k of ['height', 'slope', 'kelvin', 'moist', 'soil', 'light', 'frozen', 'pool', 'sand', 'fresh']) { const s = Float64Array.from(got[k]).sort(); console.log('  ', k.padEnd(7), [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1].map((q) => s[Math.round(q * (s.length - 1))].toPrecision(3).padStart(9)).join(' ')) }
