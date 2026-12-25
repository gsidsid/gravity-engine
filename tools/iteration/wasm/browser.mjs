// Only the headless browser, contexts and loopback listeners stay warm.
// Each mutable package lives at a unique route for exactly one request.
import { createServer } from 'node:http'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { isDeepStrictEqual } from 'node:util'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { simulate } from '../../timer.mjs'

const require = createRequire(new URL('../../../apps/web/package.json', import.meta.url))
const { chromium } = require('playwright')
const worker = readFileSync(new URL('./worker.mjs', import.meta.url))
const [scratch, width] = process.argv.slice(2)
const send = (msg) => process.stdout.write(JSON.stringify(msg) + '\n')
const channel = process.env.GRAVITY_BROWSER || 'chrome'
const browser = await chromium.launch({ channel })
const lanes = []

// This function executes inside the context's empty browser page.
function run({ path, tag, raw, hold, release }) {
  function listen(worker) {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        worker.terminate()
        reject(Error('Worker timeout'))
      }, 30000)
      worker.onerror = (event) => {
        clearTimeout(timeout)
        reject(Error(event.message))
      }
      worker.onmessage = ({ data }) => {
        clearTimeout(timeout)
        if (data.fatal) reject(Error(data.fatal))
        else resolve(data)
      }
    })
  }
  async function answer() {
    const w = new Worker(path, { type: 'module', name: tag.generation })
    const done = listen(w)
    w.postMessage({ raw, ticket: tag.ticket, revision: tag.revision, hold })
    let fresh
    try {
      fresh = await done
    } finally {
      if (!fresh?.ready) w.terminate()
    }
    if (hold) {
      if (window.held || !fresh.ready) throw Error('Missing delayed worker')
      window.held = w
      return { fresh }
    }
    if (!release) return { fresh }
    const old = window.held
    if (!old) throw Error('No superseded job')
    delete window.held
    const late = listen(old)
    old.postMessage('release')
    try {
      return { fresh, obsolete: await late }
    } finally {
      old.terminate()
    }
  }
  return answer()
}

async function setup(index) {
  const context = await browser.newContext({ serviceWorkers: 'block' })
  const page = await context.newPage()
  const lane = { index, files: new Map(), page, context, active: null }
  lane.server = createServer((req, res) => {
    const file = lane.files.get(req.url)
    res.setHeader('Cache-Control', 'no-store')
    if (req.url === '/')
      return res
        .writeHead(200, { 'Content-Type': 'text/html' })
        .end('<!doctype html><link rel="icon" href="data:,">')
    if (!file || req.method !== 'GET') return res.writeHead(404).end()
    // Fail duplicates and cross-generation requests.
    lane.files.delete(req.url)
    res.writeHead(200, { 'Content-Type': file[0] }).end(file[1])
  })
  lane.server.listen(0, '127.0.0.1')
  await once(lane.server, 'listening')
  lane.port = lane.server.address().port
  await page.goto('http://127.0.0.1:' + lane.port + '/')
  return lane
}

// A cancelled build and a later build both pass through this same gate.
function rejected(current, reply) {
  if (!current) return ['cancelled']
  return Object.keys(current).filter((k) => current[k] !== reply[k])
}
async function request(msg) {
  const { ticket, lane: index, raw, shift, hold, release } = msg
  assert.match(ticket, /^[a-f0-9]{32}$/)
  const lane = lanes[index]
  assert(lane && !lane.active && Number.isInteger(index))
  const pkg = join(scratch, 'lane-' + index, 'out-' + ticket)
  const route = '/' + ticket + '/'
  const binding = readFileSync(join(pkg, 'gravity.js'))
  const binary = readFileSync(join(pkg, 'gravity_bg.wasm'))
  const tag = { ...msg.tag, generation: randomUUID(), ticket }
  lane.active = tag
  lane.files.set(route + 'worker.mjs', ['text/javascript', worker])
  lane.files.set(route + 'gravity.js', ['text/javascript', binding])
  lane.files.set(route + 'gravity_bg.wasm', ['application/wasm', binary])
  try {
    const { fresh, obsolete } = await lane.page.evaluate(run, {
      path: route + 'worker.mjs',
      tag,
      raw,
      hold,
      release,
    })
    assert.equal(lane.files.size, 0)
    assert.deepEqual(rejected(lane.active, hold ? fresh.ready : fresh.tag), [])
    const response = {
      ...fresh,
      http_bytes: binding.length + binary.length + worker.length,
      http_requests: 3,
      node_rss_bytes: process.memoryUsage().rss,
    }
    if (hold) {
      lane.active = null
      response.cancelled = rejected(lane.active, fresh.ready)
    } else if (shift !== null) {
      const [input] = JSON.parse(raw)
      // The existing independent integral timer oracle receives the intended
      // shifted command. Calling the unmodified oracle checks the old consumer.
      const next = { ...input, start_us: String(BigInt(input.start_us) + BigInt(shift)) }
      response.expected = { rows: [simulate(next)] }
      response.valid = isDeepStrictEqual(response.expected, fresh.actual)
      response.legacy = { rows: [simulate(input)] }
      response.legacy_valid = isDeepStrictEqual(response.legacy, fresh.actual)
    }
    if (release) {
      const mismatches = rejected(lane.active, obsolete.tag)
      assert(
        mismatches.includes('ticket') &&
          mismatches.includes('generation') &&
          mismatches.includes('revision'),
      )
      response.rejected = { mismatches, ...obsolete }
    }
    return response
  } finally {
    lane.files.clear()
    lane.active = null
  }
}

try {
  for (let i = 0; i < Number(width); i++) lanes.push(await setup(i))
  send({
    browser: browser.version(),
    channel,
    ports: lanes.map((lane) => lane.port),
    playwright: require('playwright/package.json').version,
  })
  const pending = new Set()
  for await (const line of createInterface({ input: process.stdin, terminal: false })) {
    const msg = JSON.parse(line)
    const task = request(msg)
      .then((result) => send({ ticket: msg.ticket, result }))
      .catch((err) => send({ ticket: msg.ticket, error: err.message }))
      .finally(() => pending.delete(task))
    pending.add(task)
  }
  await Promise.allSettled(pending)
} finally {
  for (const lane of lanes) {
    await lane.context.close()
    lane.server.close()
  }
  await browser.close()
}
