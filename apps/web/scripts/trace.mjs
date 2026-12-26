// Prints what the graphics process does while no frame comes: node scripts/trace.mjs FILE...
import { readFileSync } from 'node:fs'
for (const file of process.argv.slice(2)) {
  const { traceEvents } = JSON.parse(readFileSync(file))
  const names = new Map(), procs = new Map()
  for (const e of traceEvents) {
    if (e.name === 'thread_name') names.set(e.pid + ':' + e.tid, e.args.name)
    if (e.name === 'process_name') procs.set(e.pid, e.args.name)
  }
  const marks = traceEvents.filter((e) => e.name === 'gap').sort((a, b) => a.ts - b.ts)
  const ends = new Map(), open = new Map(), all = []
  for (const e of [...traceEvents].sort((a, b) => a.ts - b.ts)) {
    const key = e.pid + ':' + e.tid
    if (e.ph === 'X') all.push(e)
    else if (e.ph === 'B') (open.get(key) ?? open.set(key, []).get(key)).push(e)
    else if (e.ph === 'E') { const b = open.get(key)?.pop(); if (b) all.push({ ...b, dur: e.ts - b.ts }) }
  }
  console.log(`\n== ${file.split('/').pop()}, ${traceEvents.length} events, ${marks.length} gaps, processes ${[...new Set(procs.values())]}`)
  for (const m of marks) {
    const data = m.args?.data?.detail ?? m.args?.detail
    const long = Number(typeof data === 'string' ? JSON.parse(data) : data) * 1000
    const from = m.ts - long, sums = new Map()
    for (const e of all) {
      const a = Math.max(from, e.ts), b = Math.min(m.ts, e.ts + e.dur)
      if (b <= a || !/gpu/i.test(procs.get(e.pid) ?? '')) continue
      const k = `${names.get(e.pid + ':' + e.tid)} ${e.name}`
      const s = sums.get(k) ?? [0, 0, 0]
      sums.set(k, [s[0] + b - a, s[1] + 1, Math.max(s[2], b - a)])
    }
    console.log(`-- ${Math.round(long / 1000)} ms, from ${((from - marks[0].ts) / 1e6).toFixed(1)} s after the first gap`)
    for (const [k, [t, n, top]] of [...sums].sort((a, b) => b[1][0] - a[1][0]).slice(0, 22)) console.log(`   ${Math.round(t / 1000)} ms, ${n} x, longest ${Math.round(top / 1000)}: ${k}`)
  }
}
