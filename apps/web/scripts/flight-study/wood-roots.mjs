// Optional part of wood-lawn.mjs --trees. No browser or simulated worker.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks, stripTypeScriptTypes } from 'node:module'
import { elevation, grid } from '../../src/sandbox/land/field.ts'
import { scatter } from '../../src/sandbox/land/scatter.ts'
import { block, channels, steps, texels } from '../../src/sandbox/genesis/pasture.ts'

const origin = new URL('../../src/sandbox/genesis/lawn.ts', import.meta.url)
const text = readFileSync(origin, 'utf8')
const guard = 'if (square && outside(square, trees, k, side)) continue'
assert.equal(text.split(guard).length,3)
assert.equal(text.split('held.size >= 16').length,2)
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name,context)
  },
  load(url, context, next) {
    if (!url.startsWith(origin.href+'?')) return next(url,context)
    const src = url.endsWith('?more') ? text.replace('held.size >= 16','held.size >= 96') : text.replaceAll(guard,'')
    return { format:'module', source:stripTypeScriptTypes(src), shortCircuit:true }
  },
})
const { nearbyTrees: halo, habitat } = await import(origin.href)
const { nearbyTrees: stock } = await import(origin.href+'?stock')
const { nearbyTrees: more } = await import(origin.href+'?more')
hooks.deregister()

export async function bench(land, plans) {
  const { climate } = grid(land), { patches } = scatter(land, climate)
  const top = (x,z) => elevation(land,x,z)
  function request(key) {
    const [scale,i,j] = key.split(' ').map(Number)
    const side = texels[scale]*block, n = Math.max(steps,side/16)
    return { x:i*side, z:j*side, step:side/n, n, length:channels*(n+1)**2 }
  }
  const jobs = Object.fromEntries(Object.entries(plans).map(([k,v]) => [k,v.map(request)]))
  function run(fn, tasks) {
    const local = fn(patches)
    const sample = habitat(land,climate,top,local.feet,local.crowns)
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
    return { launch, active }
  }
  const result = {}
  for (const [key,tasks] of Object.entries(jobs)) {
    if (key === 'launch' || key.endsWith('defer')) continue
    const measurements = {}
    let baseline
    for (let round = 0; round < 3; round++) {
      const names = ['stock','halo','more']
      names.push(...names.splice(0,round))
      for (const name of names) {
        const { launch,active } = run({ stock,halo,more }[name],tasks)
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
  return { result, limits:'Node CPU for habitat() on the launch seat and generated forest. Three rotations each with a fresh root cache and a synthetic all-chart warm sweep. Samples checked byte for byte. No workers, WebGL, blade delivery or game FPS.' }
}
