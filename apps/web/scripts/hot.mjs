// Where the page's own thread spends its time between start and the call that comes back.
export async function hot(page, label) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 2000 }); await cdp.send('Profiler.start')
  return async () => {
    const { profile } = await cdp.send('Profiler.stop'), own = new Map(), all = new Map()
    const nodes = new Map(profile.nodes.map((n) => [n.id, n])), up = new Map()
    for (const n of profile.nodes) for (const c of n.children ?? []) up.set(c, n.id)
    const name = (n) => `${n.callFrame.functionName || '(anonymous)'} ${n.callFrame.url.split('/').pop().replace(/-.*/, '')}:${n.callFrame.lineNumber + 1}`
    profile.samples.forEach((s, i) => {
      const d = profile.timeDeltas[i] / 1000, seen = new Set(), l0 = name(nodes.get(s))
      own.set(l0, (own.get(l0) ?? 0) + d)
      for (let k = s; k; k = up.get(k)) { const l = name(nodes.get(k)); if (!seen.has(l)) { seen.add(l); all.set(l, (all.get(l) ?? 0) + d) } }
    })
    for (const [title, m, n] of [['own', own, 40], ['calls', all, 110]]) for (const [l, d] of [...m].sort((a, b) => b[1] - a[1]).slice(0, n)) console.log('HOT', label, title, Math.round(d), l)
    await cdp.detach()
  }
}
