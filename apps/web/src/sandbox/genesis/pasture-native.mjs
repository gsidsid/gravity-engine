// Node 24, from apps/web. BUILD is a renderer fixture with the original worker.
// node src/sandbox/genesis/pasture-native.mjs BUILD BEFORE_PASTURE_TS CAPTURE.jsonl --channel chrome
// Replace BUILD with - to replay CAPTURE.jsonl without a browser.
import assert from 'node:assert/strict'
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { registerHooks, stripTypeScriptTypes } from 'node:module'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { runLive } from '../../../scripts/flight-study/wall-live.mjs'
import { root, child } from './exact.ts'
import { turf } from './sward.ts'
import * as candidate from './pasture.ts'

const { values, positionals: [build, before, capture] } = parseArgs({ allowPositionals: true, options: {
  software: { type: 'boolean' }, channel: { type: 'string' }, site: { type: 'string', default: 'dune' },
  seconds: { type: 'string', default: '12' },
} })
assert.ok(capture && ['dune', 'forest', 'city'].includes(values.site))
const source = readFileSync(before, 'utf8')
const file = new URL('./pasture.ts', import.meta.url)
assert.notEqual(source, readFileSync(file, 'utf8'))
const url = file.href + '?stock'
const hooks = registerHooks({ load(id, ctx, load) {
  return id === url ? { shortCircuit: true, format: 'module', source: stripTypeScriptTypes(source) } : load(id, ctx)
} })
const stock = await import(url)
hooks.deregister()
assert.notEqual(stock.survey, candidate.survey)

// Retain ordinary worker inputs and replies. Serialize only after flight.
function collect() {
  const orders = new WeakMap(), records = []
  const post = Worker.prototype.postMessage
  window.__pasture = { posted: 0, strew: 0 }
  Worker.prototype.postMessage = function (msg, ...rest) {
    const log = window.__live
    if (log?.start != null && !log.done) {
      const kind = ['sow', 'afar', 'survey', 'strew'].find(k => msg?.[k]?.ground instanceof Float32Array)
      if (kind === 'strew') window.__pasture.strew++
      else if (kind) {
        let pending = orders.get(this)
        if (!pending) {
          pending = new Map()
          orders.set(this, pending)
          this.addEventListener('message', ({ data }) => {
            const answer = data.plot ?? data.chart
            if (!answer || log.done || !pending.has(answer.id)) return
            const record = pending.get(answer.id)
            pending.delete(answer.id)
            records.push({ ...record, answer: structuredClone(answer), ms: data.ms })
          }, true)
        }
        pending.set(msg[kind].id, { kind, q: structuredClone(msg[kind]) })
        window.__pasture.posted++
      }
    }
    return post.call(this, msg, ...rest)
  }
  window.__pastureBatch = start => records.slice(start, start + 96).map(row =>
    JSON.stringify(row, (_, value) => {
      if (!(value instanceof ArrayBuffer || ArrayBuffer.isView(value))) return value
      const bytes = new Uint8Array(value.buffer ?? value, value.byteOffset ?? 0, value.byteLength)
      let text = ''
      for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192))
      return { type: value.constructor.name, bytes: btoa(text) }
    }))
}
if (build !== '-') {
  const { preview } = await import('vite'), { chromium } = await import('playwright')
  const args = ['--enable-gpu', '--mute-audio']
  if (values.software) args.push('--use-angle=swiftshader', '--enable-unsafe-swiftshader')
  else if (process.platform === 'darwin') args.push('--use-angle=metal')
  const server = await preview({ configFile: false, logLevel: 'error', build: { outDir: resolve(build) },
    preview: { host: '127.0.0.1', port: 0 } })
  let browser
  try {
    browser = await chromium.launch({ channel: values.channel ?? 'chromium', args })
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
    await page.addInitScript(collect)
    const log = await runLive({ page, url: 'http://127.0.0.1:' + server.httpServer.address().port,
      site: values.site, duration: Number(values.seconds) * 1000, warm: 27, timeout: 440000 })
    assert.deepEqual(log.errors, [])
    const counts = await page.evaluate(() => window.__pasture)
    writeFileSync(capture, '', { flag: 'wx' })
    let n = 0
    for (;;) {
      const rows = await page.evaluate(start => window.__pastureBatch(start), n)
      if (!rows.length) break
      n += rows.length
      appendFileSync(capture, rows.join('\n') + '\n')
    }
    console.log(JSON.stringify({ site: values.site, gpu: log.gpu, metres: log.wall.displacementM,
      start: log.before.focus, end: log.frames.at(-1).focus, ...counts, completed: n }))
  } finally {
    await browser?.close()
    await server.close()
  }
}

const jobs = readFileSync(capture, 'utf8').trim().split('\n').map(line => JSON.parse(line, (_, value) => {
  if (!value?.type || value.bytes == null) return value
  const buffer = Uint8Array.from(Buffer.from(value.bytes, 'base64')).buffer
  if (value.type === 'ArrayBuffer') return buffer
  const Type = { Float32Array, Uint8Array, Uint32Array }[value.type]
  assert.ok(Type)
  return new Type(buffer)
}))
const worlds = new Map(), counts = {}
const replay = (worker, { kind, q }) => worker[kind === 'afar' ? 'sowFar' : kind](q)
for (const job of jobs) {
  const { kind, q, ms, answer } = job
  if (!worlds.has(q.world)) worlds.set(q.world, turf(child(root(q.world), 72)))
  const key = kind + (q.scale ?? q.level ?? q.ring)
  const group = counts[key] ??= { total: 0, bare: 0, ms: 0, bareMs: 0 }
  group.total++
  group.ms += ms
  if (candidate.bareGround(worlds.get(q.world), q.ground, kind === 'survey')) {
    group.bare++
    group.bareMs += ms
  }
  assert.deepEqual(replay(stock, job), answer, 'Stock replay mismatch ' + key + ' ' + q.id)
  assert.deepEqual(replay(candidate, job), answer, 'Candidate mismatch ' + key + ' ' + q.id)
}
// A paved runway can have only far plots. Keep such captures as exact
// replay evidence for those jobs, never for an unobserved chart kernel.
assert.ok(jobs.length, 'No completed plant packets')
const surveys = jobs.filter(j => j.kind === 'survey').length
if (values.site === 'dune') assert.ok(surveys, 'Bare-ground study requires completed charts')
console.log(JSON.stringify({ packets: jobs.length, surveys, counts,
  note: 'Worker wall ms from capture, excluding unfinished jobs and litter.' }))
const timings = []
for (const worker of [stock, candidate, candidate, stock]) {
  const start = performance.now()
  const replies = jobs.map(j => replay(worker, j))
  timings.push({ worker: worker === stock ? 'stock' : 'candidate', ms: performance.now() - start })
  replies.forEach((r, i) => assert.deepEqual(r, jobs[i].answer))
}
console.log(JSON.stringify({ timings, scope: 'Exact packet replay on this Node host. No frame-time inference.' }))
