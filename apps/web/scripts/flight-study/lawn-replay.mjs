// Node 24 from apps/web. --forest uses the release src/pkg survey.
// --stock FILE compares an untouched genesis/lawn.ts from the same checkout.
// Same survey, deterministic requests. No worker, render or flight timing.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks, stripTypeScriptTypes } from 'node:module'
import { parseArgs } from 'node:util'
import { elevation, grid } from '../../src/sandbox/land/field.ts'
import { across, block, channels, rings, span, steps, texels } from '../../src/sandbox/genesis/pasture.ts'

const { values: { forest, stock } } = parseArgs({options: { forest: {type:'boolean'}, stock: {type:'string'} }})
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
  load(url, context, next) {
    if (!url.endsWith('/genesis/lawn.ts?stock')) return next(url, context)
    const source = stripTypeScriptTypes(readFileSync(stock, 'utf8'))
    return { format: 'module', shortCircuit: true, source }
  },
})
const live = await import('../../src/sandbox/genesis/lawn.ts')
const reference = stock ? await import('../../src/sandbox/genesis/lawn.ts?stock') : live
hooks.deregister()

async function real() {
  const { initSync, landscape_share, ground_seat } = await import('../../src/pkg/gravity.js')
  const { goTo } = await import('../../src/sandbox/simulation/body.ts')
  const { worldFor } = await import('../../src/sandbox/simulation/worlds.ts')
  const { initialSurvey, launchParameters } = await import('../../src/sandbox/simulation/launch.ts')
  const { seating, unpack, unseat } = await import('../../src/sandbox/simulation/survey.ts')
  const { groundOf } = await import('../../src/sandbox/land/groundwork.ts')
  const { scatter } = await import('../../src/sandbox/land/scatter.ts')
  initSync({module: readFileSync('src/pkg/gravity_bg.wasm')})
  const { setup } = launchParameters('flight=forest&day=7')
  const world = worldFor(setup), key = JSON.stringify(world), at = initialSurvey(setup)
  goTo(world)
  const land = groundOf(world, unpack(landscape_share(key, 0, 1, ...at)), at)
  const { step, half, rows } = seating
  land.seat = { step, ...unseat(ground_seat(key, step / 8, half, 0, rows, ...at)) }
  const { climate } = grid(land), { patches } = scatter(land, climate)
  return { land, climate, patches }
}

function dense() {
  const land = {
    theme: 'meadow', seed: 26, axis: Float64Array.of(-4096, 4096),
    vertices: Float32Array.from(Array(4).fill([12, 0.5, 0.03, 288]).flat()),
  }
  const climate = Float32Array.from(Array(4).fill([0, 0, 288, 0.8]).flat())
  const patches = []
  let seed = 2517
  const roll = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32)
  // Two independent bands per ownership square, interleaved in survey order.
  for (let band = 0; band < 2; band++) for (let j = -4; j < 4; j++) for (let i = -4; i < 4; i++) {
    const trees = new Float32Array(2048 * 8)
    for (let k = 0; k < trees.length; k += 8) {
      trees[k] = (i + roll()) * 384
      trees[k + 2] = (j + roll()) * 384
      trees[k + 3] = k % 24 ? roll() * 2 : 5 + roll() * 25
      trees[k + 7] = Math.floor(roll() * 3)
    }
    patches.push({ x: (i + 0.5) * 384, z: (j + 0.5) * 384, trees })
  }
  return { land, climate, patches }
}

const { land, patches, climate } = forest ? await real() : dense()
assert.ok(patches.length)
const [east, south] = land.at ?? [0, 0]
const requests = []
function add(name, side, n, width, dx = 0) {
  const square = []
  for (let j = -width / 2; j < width / 2; j++) for (let i = -width / 2; i < width / 2; i++) {
    const x = (Math.round((east + dx) / side) + i) * side, z = (Math.round(south / side) + j) * side
    square.push({ name, side, n, x, z, d: Math.hypot(i + 0.5, j + 0.5) })
  }
  requests.push(...square.sort((a,b) => a.d - b.d))
}
for (const texel of texels) add('chart', texel * block, Math.max(steps, texel * block / 16), across / block)
for (const { side } of rings) add('field', side, Math.min(16, Math.max(4, side / 8)), 4)
for (const name of ['blade', 'litter']) add(name, span, steps, 12)
for (const dx of [640, 0]) add('revisit', 128, 8, 8, dx)
const count = requests.reduce((n,r) => n + (r.n + 1) ** 2, 0)

function replay(api, mode) {
  // The fine cover cache keys off seat identity. Every run starts cold.
  const data = land.seat ? { ...land, seat: { ...land.seat } } : land
  const output = new Float32Array(count * channels), leaves = []
  let feet = 0, cursor = 0
  const start = performance.now()
  const trees = mode === 'global'
    ? { feet: api.feet(patches), crowns: api.crowns(patches), shedders: api.shedders(patches) }
    : api.nearbyTrees(patches)
  const sample = api.habitat(data, climate, (x,z) => elevation(data,x,z),
    (x,z) => { feet++; return trees.feet(x,z) }, trees.crowns)
  const ms = {}
  for (const { name, x, z, side, n } of requests) {
    const now = performance.now()
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      sample(x + (i * side) / n, z + (j * side) / n, output, cursor)
      cursor += channels
    }
    if (name === 'litter') leaves.push(trees.shedders(x + side / 2, z + side / 2))
    ms[name] = (ms[name] ?? 0) + performance.now() - now
  }
  const total = performance.now() - start
  assert.ok(feet > 0 && output.every(Number.isFinite))
  assert.equal(cursor, output.length)
  return { output, leaves, stats: { mode, total, ms, feet } }
}
const runs = []
let expected
const baseline = stock ? 'stock' : 'global'
for (const mode of [baseline, 'indexed', 'indexed', baseline]) {
  const run = replay(mode === baseline ? reference : live, mode)
  expected ??= run
  assert.equal(run.stats.feet, expected.stats.feet)
  assert.deepEqual(run.leaves, expected.leaves)
  const a = new Uint32Array(run.output.buffer), b = new Uint32Array(expected.output.buffer)
  const mismatch = a.findIndex((v, i) => v !== b[i])
  assert.equal(mismatch, -1, `first differing scalar ${mismatch} (${mode})`)
  runs.push(run.stats)
}
console.log(JSON.stringify({ dataset: forest ? 'forest' : 'dense', patches: patches.length,
  plants: patches.reduce((n,p) => n + p.trees.length / 8, 0), samples: count, channels,
  litterQueries: expected.leaves.length, bitExact: true, runs }, null, 2))
