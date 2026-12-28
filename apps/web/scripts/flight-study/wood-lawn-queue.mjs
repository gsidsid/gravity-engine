// wood-lawn.mjs --queue. Exercise the real near, distant and chart queues
// together. Use a fixed sample count for the time-sliced distant field reader.
// The worker returns no geometry. Only request, staleness, rise and coverage
// are modeled. No performance, visual approval or blade counts from this run.
import assert from 'node:assert/strict'
import { registerHooks, stripTypeScriptTypes } from 'node:module'
import { readFileSync } from 'node:fs'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'
import { frameEdges } from '../../src/sandbox/genesis/order.ts'
import { grid, elevation } from '../../src/sandbox/land/field.ts'
import { scatter } from '../../src/sandbox/land/scatter.ts'
import { look, seen } from '../../src/sandbox/view/detail.ts'
import { across, block, texels, tuftCell } from '../../src/sandbox/genesis/pasture.ts'

const original = new URL('../../src/sandbox/genesis/lawn.ts', import.meta.url)
const afar = new URL('./afar.ts',original)
const hooks = registerHooks({
  resolve(name,context,next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name,context)
  },
  load(url,context,next) {
    if (url !== original.href && url !== afar.href) return next(url,context)
    let src = readFileSync(new URL(url),'utf8')
    if (url === original.href) {
      const before = 'rank: chartRank(data, view, eye, east, south, scale, off),'
      assert.equal(src.split(before).length,2)
      src = src.replace(before, 'rank: globalThis.chartPriority ? globalThis.chartPriority(i,j,scale,3+off*.35-2*scale) : chartRank(data, view, eye, east, south, scale, off),')
    } else src = src.replaceAll('performance.now()','globalThis.plotClock()')
    return { format:'module', source:stripTypeScriptTypes(src), shortCircuit:true }
  },
})
const { lawn } = await import(original.href)
hooks.deregister()
const row = across / block, count = row*row*texels.length
const wrap = i => ((i%row)+row)%row
const index = (i,j,l) => (l*row+wrap(j))*row+wrap(i)
let garden
export function replay(land,frames,inputs,pass,squares) {
  if (!garden) {
    const { climate } = grid(land)
    garden = { climate, patches:scatter(land,climate).patches }
  }
  const windows = frames.map(frame => {
    const cells = squares(frame,8)
    const { observer:[x,y,z], view, projection } = frame
    const e = frameEdges(Matrix.FromArray(view).multiply(Matrix.FromArray(projection)).m)
    for (const c of cells) {
      const [,i,j] = c.key.split(' ').map(Number)
      const t = texels[c.l], side = t*block, a = (i+.5)*side, b = (j+.5)*side
      const dx = a-x, dy = elevation(land,a,b)-y, dz = b-z
      let core = true
      for (let k = 0; k < 12; k += 3)
        if (dx*e[k]+dy*e[k+1]+dz*e[k+2]+(Math.abs(e[k])+Math.abs(e[k+2]))*(side/2+t+1)+Math.abs(e[k+1])*2 < 0)
          core = false
      c.core = core
      c.bonus = Math.hypot(dx,dz)/side
    }
    return cells
  })
  function run(policy,weighted) {
    const engine = new NullEngine({ renderWidth:1280, renderHeight:720, textureSize:512 })
    const scene = new Scene(engine), root = new TransformNode('land',scene)
    const camera = scene.activeCamera = new FreeCamera('eye',Vector3.Zero(),scene)
    const texture = RawTexture.CreateRGBATexture(new Uint8Array(16),2,2,scene,false)
    const jobs = [], owners = Array(count), share = new Uint8Array(count)
    let i = 0, clock = 0, active, warm = true, submitted, stale = 0, adds = 0
    const pending = () => ({ chart:[0,0,0,0], afar:0, sow:0, strew:0 })
    const submittedChart = []
    globalThis.plotClock = () => clock += .006
    globalThis.chartPriority = policy === 'live' ? undefined : (a,b,l,rank) => {
      if (policy === 'stock' || frames[i].cameraHeight < 12) return rank
      const c = windows[i][index(a,b,l)]
      assert.equal(c.key,l+' '+a+' '+b)
      if (policy === 'rank') return rank + (c.possible ? 0 : 1000)
      if (policy === 'bands') return rank + (c.core ? 0 : c.possible ? 500 : 1000)
      return c.core ? 7+c.bonus : rank+(c.possible ? 500 : 1000)
    }
    globalThis.Worker = class {
      postMessage(task) {
        const kind = Object.keys(task)[0], p = task[kind]
        const job = { worker:this,kind,p,warm,paid:0 }
        jobs.push(job)
        if (!warm) {
          if (kind === 'survey') {
            submitted.chart[p.scale]++
            submittedChart.push(job)
          } else submitted[kind]++
        }
      }
      terminate() {}
    }
    engine.getDeltaTime = () => 50
    engine.updateTextureData = (_t, data, x, y, w, h) => {
      if (w === block && h === block) {
        assert.ok(active?.kind === 'survey')
        const slot = y/block*row+x/block
        const { i,j,scale } = active.p
        assert.equal(slot,index(i,j,scale))
        owners[slot] = active
        active.arrived = true
      }
      if (y === across*texels.length) {
        const side = block/tuftCell
        for (let k = 0; k < count; k++)
          share[k] = data[((k%row)*side+Math.floor(k/row)*side*w)*4+1]
      }
    }
    const turf = lawn(root,land,garden.climate,{ defines:[], uniforms:[], samplers:[] },texture,
      new Vector3(...land.at,9100),texture,true,garden.patches)
    function update() {
      const f = frames[i]
      clock += 50
      look(f.fov,f.output[1])
      camera.fov = f.fov
      const vp = Matrix.FromArray(f.view).multiply(Matrix.FromArray(f.projection))
      camera.getTransformationMatrix = () => vp
      camera.getDirectionToRef = (_,v) => v.set(-f.view[2],-f.view[6],-f.view[10])
      turf.update(...f.observer,seen().pixel)
    }
    function drain(budget) {
      while (jobs.length && budget > 0) {
        active = jobs[0]
        const { p,kind,worker } = active
        const cost = weighted && kind === 'survey' ? Math.max(1,p.scale) : 1
        const paid = Math.min(budget,cost-active.paid)
        budget -= paid
        active.paid += paid
        if (active.paid < cost) return
        jobs.shift()
        const data = kind === 'survey' ? { chart:{ id:p.id, pixels:new Uint8Array(block*block*4), heights:new Float32Array((block/tuftCell)**2) } }
          : kind === 'strew' ? { strewn:{ id:p.id, indices:new Uint16Array() } }
          : { plot:{ id:p.id, level:p.level??p.ring, count:0 } }
        worker.onmessage({ data:{ ...data,ms:1 } })
        if (!warm && kind === 'survey' && !active.arrived) stale++
        active = undefined
      }
    }
    try {
      do {
        update()
        drain(8192)
        assert.ok(++adds < 300)
      } while (!turf.stats.whole || jobs.length)
      warm = false
      submitted = pending()
      let weight = 0, absent = 0, missing = 0
      for (i = 1; i < frames.length; i++) {
        drain(inputs[i].budget)
        update()
        for (const c of windows[i]) {
          const slot = c.index, w = inputs[i].weights[slot]
          if (share[slot]) {
            const { scale,i,j } = owners[slot].p
            assert.equal(c.key,scale+' '+i+' '+j,'Stale owner displayed')
            if (w) owners[slot].used = true
          }
          weight += w
          missing += w * (1 - share[slot]/255)
          if (!share[slot]) absent += w
        }
      }
      const unused = submittedChart.filter(job => !job.used && job.arrived && !owners.includes(job)).length
      const result = { pass,policy,weighted,submitted,stale,unused,
        pending:jobs.length, absent:absent/weight, missing:missing/weight }
      console.log(result)
      return result
    } finally {
      turf.dispose()
      scene.dispose()
      engine.dispose()
      delete globalThis.Worker
      delete globalThis.plotClock
      delete globalThis.chartPriority
    }
  }
  return [false,true].flatMap(weighted => ['stock','rank','bands','core','live'].map(policy => run(policy,weighted)))
}
