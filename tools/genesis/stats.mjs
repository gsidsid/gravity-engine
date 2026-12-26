const G = new URL('../../apps/web/src/sandbox/genesis/', import.meta.url).href
const { worlds } = await import(G + 'testworlds.ts')
const { settle, processes } = await import(G + 'processes.ts')
const name = process.argv[2], n = Number(process.argv[3] ?? 160), cell = Number(process.argv[4] ?? 100)
const q = (a) => { const s = Float64Array.from(a).sort(); return [0, .1, .5, .9, 1].map((t) => s[Math.round(t * (s.length - 1))].toPrecision(4)).join(' ') }
const list = processes.map((p) => ({ ...p, act(g, ...a) { p.act(g, ...a); if (a[2] % 4 === 0) { let bad = 0; for (const v of g.rock) if (!Number.isFinite(v)) bad++; for (const v of g.loose) if (!Number.isFinite(v)) bad++; console.log(a[2], p.name, bad ? 'BAD ' + bad : '', '| rock', q(g.rock), '| loose', q(g.loose), '| ice', q(g.ice)) } } }))
settle(worlds[name], n, cell, 12, list)
