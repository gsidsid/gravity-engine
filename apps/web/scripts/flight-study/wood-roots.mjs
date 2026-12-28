// Optional part of wood-lawn.mjs --trees. No browser or simulated worker.
// Add --stock FILE for a true baseline from an untouched genesis/lawn.ts.
// Always isolate the index size with the same source and identical requests.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks, stripTypeScriptTypes } from 'node:module'
import { elevation, grid } from '../../src/sandbox/land/field.ts'
import { scatter } from '../../src/sandbox/land/scatter.ts'
import { block, channels, steps, texels } from '../../src/sandbox/genesis/pasture.ts'

const origin = new URL('../../src/sandbox/genesis/lawn.ts', import.meta.url)
const text = readFileSync(origin, 'utf8')
const file = process.argv.indexOf('--stock')
const stock = file === -1 ? undefined : readFileSync(process.argv[file + 1], 'utf8')
const guard = 'held.size >= 128'
assert.equal(text.split(guard).length, 2)
if (stock !== undefined) assert.notEqual(stock, text)
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name,context)
  },
  load(url, context, next) {
    if (url !== origin.href+'?small' && url !== origin.href+'?stock') return next(url,context)
    const src = url.endsWith('?stock') ? stock : text.replace(guard, 'held.size >= 16')
    return { format:'module', source:stripTypeScriptTypes(src), shortCircuit:true }
  },
})
const paths = {}
if (stock !== undefined) paths.stock = await import(origin.href+'?stock')
paths.index16 = await import(origin.href+'?small')
paths.index128 = await import(origin.href)
hooks.deregister()

export async function bench(land, plans) {
  const { climate } = grid(land), { patches } = scatter(land, climate)
  function request(key) {
    const [scale,i,j] = key.split(' ').map(Number)
    const side = texels[scale]*block, n = Math.max(steps,side/16)
    return { x:i*side, z:j*side, step:side/n, n, length:channels*(n+1)**2 }
  }
  const jobs = Object.fromEntries(Object.entries(plans).map(([k,v]) => [k,v.map(request)]))
  function run(api, tasks) {
    // reading() keys its fine woodland cache by seat identity.
    const data = { ...land, seat: { ...land.seat } }
    const started = performance.now()
    const local = api.nearbyTrees(patches)
    const sample = api.habitat(data,climate,(x,z) => elevation(data,x,z),local.feet,local.crowns)
    const setup = performance.now()-started
    function read(tasks) {
      const data = new Float32Array(tasks.reduce((n,t) => n+t.length,0))
      let k = 0
      const start = performance.now()
      for (const p of tasks) {
        for (let j = 0; j <= p.n; j++) for (let i = 0; i <= p.n; i++) {
          sample(p.x+i*p.step,p.z+j*p.step,data,k)
          k += channels
        }
      }
      const ms = performance.now()-start
      assert.equal(k,data.length)
      return { ms, bytes:Buffer.from(data.buffer) }
    }
    const launch = read(jobs.launch), active = read(tasks)
    launch.ms += setup
    return { launch, active }
  }
  const result = {}
  for (const [key,tasks] of Object.entries(jobs)) {
    if (key === 'launch' || key.endsWith('defer')) continue
    const measurements = {}
    let baseline
    const variants = Object.keys(paths)
    for (let round = 0; round < variants.length; round++) {
      const names = variants.slice()
      names.push(...names.splice(0,round))
      for (const name of names) {
        const { launch,active } = run(paths[name],tasks)
        baseline ??= { launch,active }
        assert.equal(Buffer.compare(launch.bytes,baseline.launch.bytes),0)
        assert.equal(Buffer.compare(active.bytes,baseline.active.bytes),0)
        const m = measurements[name] ??= { launchMs:[], activeMs:[] }
        m.launchMs.push(launch.ms)
        m.activeMs.push(active.ms)
      }
    }
    console.log(key,tasks.length,measurements)
    result[key] = { jobs:tasks.length, bytes:baseline.active.bytes.length, measurements }
  }
  return { result, limits:'Node elapsed time for grass inputs on the generated forest. Optional stock file, 16-square index and live 128-square index. Each variant runs first once with fresh caches. Launch includes setup and a synthetic all-chart sweep. Samples checked byte for byte. No workers, WebGL, blade delivery or game FPS.' }
}
