// Prints what fills a CPU profile: node scripts/profile.mjs FILE...
import { existsSync, readFileSync } from 'node:fs'
for (const file of process.argv.slice(2)) {
  const { nodes, samples, timeDeltas, startTime } = JSON.parse(readFileSync(file))
  const by = new Map(nodes.map((n) => [n.id, n])), up = new Map()
  for (const n of nodes) for (const c of n.children ?? []) up.set(c, n.id)
  const label = (n) => { const f = n.callFrame; return `${f.functionName || '(anonymous)'} ${f.url.split('/').pop()}:${f.lineNumber + 1}` }
  // Spans without a pause, by what they called.
  const spans = []
  let span, clock = 0
  samples.forEach((id, i) => {
    clock += timeDeltas[i] / 1000
    const dt = (timeDeltas[i + 1] ?? 0) / 1000, name = by.get(id).callFrame.functionName
    if (name === '(idle)') return void (span = undefined)
    if (!span) spans.push((span = { at: clock, ms: 0, all: new Map() }))
    span.ms += dt
    const seen = new Set()
    for (let k = id; k; k = up.get(k)) seen.add(label(by.get(k)))
    for (const s of seen) span.all.set(s, (span.all.get(s) ?? 0) + dt)
  })
  const own = new Map(), all = new Map(), seconds = []
  let t = 0
  const add = (m, k, v) => m.set(k, (m.get(k) ?? 0) + v)
  samples.forEach((id, i) => {
    const dt = (timeDeltas[i + 1] ?? 0) / 1000
    t += timeDeltas[i] / 1000
    add(own, label(by.get(id)), dt)
    const seen = new Set()
    for (let k = id; k; k = up.get(k)) seen.add(label(by.get(k)))
    for (const s of seen) add(all, s, dt)
    const bin = (seconds[Math.floor(t / 500)] ??= new Map())
    for (const s of seen) if (!/^\((root)\)/.test(s)) add(bin, s, dt)
  })
  const plain = /_renderFrame|_processFrame|_renderLoop|_boundRender|_renderForCamera|_processSubCameras|flushPassive|recursivelyTrav|commit|\(root\)|performWork/
  const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${Math.round(v)} ${k}`)
  console.log(`\n== ${file.split('/').pop()}, ${Math.round(t)} ms\n-- own\n${top(own, 35).join('\n')}\n-- with what they call\n${top(all, 110).join('\n')}\n-- long spans`)
  for (const x of spans.sort((a, b) => b.ms - a.ms).slice(0, 40))
    console.log(`${(x.at / 1000).toFixed(1)} s, ${Math.round(x.ms)} ms: ${top(new Map([...x.all].filter(([k]) => !plain.test(k))), 16).join(' | ')}`)
  // What the page did while no frame came.
  const gaps = file.replace(/cpuprofile$/, 'gaps.json')
  if (!existsSync(gaps)) continue
  console.log('-- gaps between frames')
  for (const [from, long] of JSON.parse(readFileSync(gaps))) {
    const did = new Map(), alone = new Map()
    let now = 0
    samples.forEach((id, i) => {
      now += timeDeltas[i] / 1000
      if (now < from || now > from + long) return
      const dt = (timeDeltas[i + 1] ?? 0) / 1000, seen = new Set()
      add(alone, label(by.get(id)), dt)
      for (let k = id; k; k = up.get(k)) seen.add(label(by.get(k)))
      for (const x of seen) if (!plain.test(x)) add(did, x, dt)
    })
    console.log(`${(from / 1000).toFixed(1)} s, ${long} ms: own ${top(alone, 5).join(' | ')} -- all ${top(did, 14).join(' | ')}`)
  }
}
