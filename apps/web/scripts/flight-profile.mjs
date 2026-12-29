// Main-thread sampling only. console.profile starts V8 in the same turn as
// the first route update, without awaiting a round trip to Node per frame.
import { readFileSync, writeFileSync } from 'node:fs'
import { SourceMap } from 'node:module'
import { join } from 'node:path'

export function cpuTimer(engine, trace) {
  return {
    begin() {
      if (trace.beginMs != null) return
      trace.beginMs = performance.now()
      console.profile('Flight replay')
    },
    end() {},
    close() {
      if (trace.beginMs == null) return
      return new Promise(done => engine.onEndFrameObservable.addOnce(() => {
        trace.endMs = performance.now()
        console.profileEnd('Flight replay')
        done()
      }))
    },
  }
}

// Installed before the game modules load. The recorder creates the frame
// timer on the first ready pose, before warmup or any replay updates.
export function launchTimer() {
  const beginMs = performance.now()
  console.profile('Flight launch')
  return (_engine, trace) => {
    trace.beginMs = beginMs
    trace.endMs = performance.now()
    console.profileEnd('Flight launch')
  }
}

function location({ url, lineNumber, columnNumber, functionName }, maps) {
  if (functionName === '(idle)') return { group: 'idle' }
  if (functionName === '(garbage collector)') return { group: 'gc' }
  if (functionName === '(program)') return { group: 'program' }
  if (url.endsWith('flight-recorder.js')) return { group: 'recorder', functionName }
  if (url.startsWith('wasm:')) return { group: 'wasm', functionName }
  const entry = maps(url)?.findEntry(lineNumber, columnNumber)
  const source = entry?.originalSource?.replaceAll('\\', '/').replace(/^(.*\/)?(src|node_modules)\//, '$2/')
  if (!source) return { group: 'unattributed', functionName, url, line: lineNumber + 1, column: columnNumber + 1 }
  const subtree = source.match(/^src\/(?:sandbox\/)?([^/]+)\//)?.[1]
  const group = subtree ? 'game/' + subtree : source.startsWith('node_modules/@babylonjs/') ? 'babylon' :
    source.startsWith('node_modules/') ? 'dependencies' : 'unattributed'
  return { group, source, line: entry.originalLine + 1, column: entry.originalColumn + 1, functionName: entry.name || functionName }
}

// A sample appears once in each breakdown. The nearest game caller can
// explain Babylon work without adding its inclusive time to leaf time.
export function cpuSummary(profile, maps, symbols = {}) {
  const { nodes, samples = [], timeDeltas = [], startTime, endTime } = profile
  if (!samples.length) return { unavailable: 'No main-thread samples' }
  const parent = new Map(), hits = new Map(), self = {}, byCaller = {}
  for (const node of nodes) {
    symbols[node.id] = location(node.callFrame, maps)
    for (const child of node.children ?? []) parent.set(child, node.id)
  }
  for (const id of samples) {
    const group = symbols[id]?.group ?? 'unattributed'
    let caller = group
    if (!['idle', 'gc', 'program'].includes(group)) {
      for (let p = id; p != null; p = parent.get(p)) {
        const name = symbols[p]?.group
        if (name?.startsWith('game/') || name === 'recorder') { caller = name; break }
      }
    }
    self[group] = (self[group] ?? 0) + 1
    byCaller[caller] = (byCaller[caller] ?? 0) + 1
    hits.set(id, (hits.get(id) ?? 0) + 1)
  }
  const top = [...hits].filter(([id]) => !['idle', 'gc', 'program'].includes(symbols[id]?.group))
    .sort((a, b) => b[1] - a[1]).slice(0, 15).map(([id, count]) => ({ id, count, ...symbols[id] }))
  return { samples: samples.length, wallMs: (endTime - startTime) / 1000,
    longestSampleGapMs: timeDeltas.reduce((max, t) => Math.max(max, t), 0) / 1000,
    unit: 'V8 main-thread samples, exclusive leaf and nearest game caller reported separately',
    self, byCaller, top }
}

export async function startCpuProfile(page, dist, out, phase = 'cpu') {
  const session = await page.context().newCDPSession(page)
  const title = phase === 'launch' ? 'Flight launch' : 'Flight replay'
  let profile
  session.on('Profiler.consoleProfileFinished', event => {
    if (event.title === title) profile = event.profile
  })
  await session.send('Profiler.enable')
  await session.send('Profiler.setSamplingInterval', { interval: 1000 })
  return async () => {
    await session.send('Profiler.disable')
    await session.detach()
    if (!profile) return { unavailable: 'No complete V8 profile for ' + title }
    writeFileSync(join(out, 'main.cpuprofile'), JSON.stringify(profile))
    const cache = new Map(), missingMaps = [], symbols = {}
    const result = cpuSummary(profile, url => {
      const file = url.match(/^http:\/\/127\.0\.0\.1:\d+\/assets\/([\w.-]+\.js)$/)?.[1]
      if (!file) return
      if (!cache.has(file)) {
        try { cache.set(file, new SourceMap(JSON.parse(readFileSync(join(dist, 'assets', file + '.map'), 'utf8')))) }
        catch { cache.set(file, null); missingMaps.push(file) }
      }
      return cache.get(file)
    }, symbols)
    writeFileSync(join(out, 'main.symbols.json'), JSON.stringify(symbols))
    return { ...result, missingMaps }
  }
}
