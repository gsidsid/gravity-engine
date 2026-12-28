// Node 24 from apps/web. One low-street route pair from profile.mjs.
// node scripts/flight-study/terrain-request.mjs CAPTURE NEW.json 1,2 stock,active
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { join } from 'node:path'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { launchParameters } from '../../src/sandbox/simulation/launch.ts'
import { worldFor } from '../../src/sandbox/simulation/worlds.ts'
import { goTo } from '../../src/sandbox/simulation/body.ts'
import { unpack } from '../../src/sandbox/simulation/survey.ts'
import { gridTile, woodland } from '../../src/sandbox/land/tile.ts'
import { surveyAxis } from '../../src/sandbox/land/footing.ts'
import { look, grain } from '../../src/sandbox/view/detail.ts'

const [dir,file,counts='1,2',selection='stock,support,chain,active']=process.argv.slice(2)
const policies=selection.split(',')
assert(policies.every(name=>['stock','centre','ring','support','chain','parallel','active'].includes(name)))
const quotas=counts.split(',').map(Number)
assert(file&&quotas.every(q=>Number.isInteger(q)&&q>0&&q<=8),'Supply CAPTURE NEW.json [replies/frame]')
const routes=['timed','zoom'].map(mode=>JSON.parse(readFileSync(join(dir,mode+'.json'),'utf8')))
const route=routes[0]
for(const log of routes){
  assert(log.done&&log.site==='city'&&log.lowStreet&&log.frames.length===log.steps+1&&!log.errors.length)
  assert.deepEqual(log.origin,route.origin)
  assert(log.frames.every(f=>f.observer&&f.requiredMetres&&f.view.length===16))
}
const {setup}=launchParameters('flight='+route.query), world=worldFor(setup)
assert(world.port)
assert.deepEqual(world.place,route.launch.place)
const engine=await import('../../src/pkg/gravity.js')
engine.initSync({module:readFileSync(new URL('../../src/pkg/gravity_bg.wasm',import.meta.url))})
goTo(world)
const key=JSON.stringify(world),woods=woodland(world)
const {east,south,vertices}=unpack(engine.landscape(key,false,0,0))
const survey={axis:east,south,vertices,port:true},axis=surveyAxis(east,south)
assert(axis)
const cache=new Map()
const id=k=>[k.level,k.x,k.z].join(':')
function packet(k){
  if(!cache.has(id(k)))cache.set(id(k),gridTile(engine.ground_tile(key,k.level,k.x,k.z),k,woods))
  return cache.get(id(k))
}

// Use the production scheduler, live transition code and 160 MiB accounting.
// Limit patches to the in-memory module and refuse a moved insertion point.
const path=new URL('../../src/sandbox/land/tiles.ts',import.meta.url)
const original=readFileSync(path,'utf8')
const applied=original.includes('let portSweep = false')
function experiment(policy){
  let source=original.replaceAll('performance.now()','globalThis.__requests.now')
  function replace(anchor,code){
    assert.equal(source.split(anchor).length,2,'Scheduler changed around '+anchor)
    source=source.replace(anchor,code)
  }
  // Distinguish packets not installed from complete hidden families.
  replace('const out = covered ? stepped(refine(found, eye, !stitched && !fast),',`
    const refined = covered ? refine(found, eye, !stitched && !fast) : []
    globalThis.__requests.raw=refined.find(n=>Math.floor(eye.x/n.size)===n.x&&Math.floor(eye.z/n.size)===n.z)?.level
    const out = covered ? stepped(refined,`)
  replace('wanted.sort(order)','wanted.sort(order); globalThis.__requests.capture(nodes,wanted,under?.level)')
  // Active always runs the checked-out policy. Restore both original
  // priorities before evaluating any of the in-memory alternatives.
  if(policy==='active')return source
  if(applied){
    replace('if (portSweep && strict && eye.y - n.high < reach)', 'if (false)')
    replace('if (focused && (stationary || portSweep) && reach && clearance < reach.four)',
      'if (focused && stationary && reach && clearance < reach.four)')
  }
  if(policy==='support'){
    // Test just the coarser support chain with no changes inside refine().
    replace('if (focused && stationary && reach && clearance < reach.four)',
      'if (focused && reach && clearance < reach.four && (stationary || survey?.port && speed <= cell*quads/2 && clearance <= reach.two))')
  }else if(policy!=='stock'){
    // Move the same requests up the queue. At standard flight speeds the
    // 2 m split needs the diagonal 4 m neighbours even after leaving rest.
    const pad=policy==='centre'?'0':'n.level === 0 ? cell * quads / 2 : 0'
    replace('candidates.push({ n, rank:',`
      if (survey?.port && strict && horizon && speed <= cell * quads / 2 && eye.y - n.high < reach) {
        const at = crossing(n, ${pad})
        if (at <= -.2) rank = Math.min(rank, at + .01)
      }
      candidates.push({ n, rank:`)
    // To support a split parent, include one neighbouring child of its
    // parent. Across levels the required pad telescopes to n.size - 256.
    if(policy==='chain'||policy==='parallel')
      replace('if (focused && stationary && reach && clearance < reach.four)',
        'if (focused && (stationary || survey?.port && speed <= cell*quads/2) && reach && clearance < reach.four)')
    if(policy==='parallel')
      replace('if (complete || descent || nearLens && crossing(child,',
        'if (complete || descent || strict && survey?.port && horizon && speed <= cell*quads/2 && crossing(child,0) <= -.2 || nearLens && crossing(child,')
  }
  return source
}
const hooks=registerHooks({
  resolve(name,context,next){
    if(context.parentURL?.includes('/src/sandbox/')){
      if(name.startsWith('@babylonjs/core/')&&!name.endsWith('.js'))name+='.js'
      if(/^\.\.?\//.test(name)&&!/\.(ts|json|js)$/.test(name))name+='.ts'
    }
    return next(name,context)
  },
  load(url,context,next){
    if(url.startsWith(path.href+'?'))return {format:'module-typescript',shortCircuit:true,source:experiment(url.split('?')[1])}
    return next(url,context)
  },
})
const {footings}=await import('../../src/sandbox/land/footings.ts')
const factories={}
for(const name of policies)factories[name]=(await import(path.href+'?'+name)).createTiles
hooks.deregister()

function replay(policy,quota){
  const gpu=new NullEngine(),scene=new Scene(gpu)
  gpu.updateTextureData=()=>{}
  const root=new TransformNode('survey',scene),material=new StandardMaterial('surface',scene)
  const ledger=footings(scene,true,axis)
  const eye=new Vector3(),velocity=new Vector3(),gaze=new Vector3()
  const queue=[],requests=[],seen=new Set()
  let phase,frame,probe
  const clock=globalThis.__requests={now:1000,capture(nodes,wanted,target){
    probe={raw:clock.raw,target}
    if(target===-2)return
    // Missing terms of the exact 2 m support chain at the current eye.
    const x=Math.floor(eye.x/256),z=Math.floor(eye.z/256)
    const missing=[]
    for(let level=-1;level<=2;level++){
      const scale=2**(level+1),pad=scale-1
      for(let i=Math.floor((x-pad)/scale);i<=Math.floor((x+pad)/scale);i++)
        for(let j=Math.floor((z-pad)/scale);j<=Math.floor((z+pad)/scale);j++)
          for(let k=0;k<4;k++){
            const name=[level-1,2*i+(k&1),2*j+(k>>1)].join(':'),n=nodes.get(name)
            if(n?.mesh)continue
            const position=n?.asked?-2:wanted.findIndex(t=>t.n===n)
            missing.push({name,position,rank:wanted[position]?.rank})
          }
      if(missing.length){probe.missing=missing;break}
    }
  }}
  function ask(k){
    assert(queue.length<8&&!queue.some(q=>id(k)===id(q)),'Duplicate or excessive job')
    queue.push(k)
    if(phase)requests.push({phase,frame,key:id(k),repeat:seen.has(id(k))})
    seen.add(id(k))
  }
  const tiles=factories[policy](scene,root,material,()=>{throw Error('Expected survey axis')},ask,[],ledger,survey,undefined,grain)
  function update(f,log,count){
    if(f){
      look(f.fov,f.output[1])
      eye.set(...f.observer)
      velocity.set(0,0,0)
      if(log.mode==='timed')velocity.set(log.speed*Math.cos(log.route.yaw),0,log.speed*Math.sin(log.route.yaw))
      gaze.set(-f.view[2],-f.view[6],-f.view[10])
      root.position.set(-f.focus[0],-f.altitude,-f.focus[1])
    }
    clock.now+=Math.max(1,f?.dt??100)
    tiles.update(eye,velocity,gaze)
    const s=tiles.stats
    assert(s.gpuBytes<=160*1024*1024&&s.waiting===queue.length)
    const row={frame,metres:s.metres,required:f?.requiredMetres,ready:s.lensReady,covered:s.covered,
      wanted:s.wanted,moving:s.moving,gpuBytes:s.gpuBytes,...probe}
    for(let i=0;i<count&&queue.length;i++){
      const next=queue.shift()
      tiles.receive(next,packet(next))
    }
    return row
  }
  // Use a fixed settled launch before the cut, with the same chart and
  // offset but the captured route's camera height, heading and FOV.
  const first=route.frames[0], [a,b]=route.origin.offset
  look(first.fov,first.output[1])
  root.position.set(-a,-first.altitude,-b)
  eye.set(a+first.eye[0],first.observer[1],b+first.eye[2])
  gaze.set(-first.view[2],-first.view[6],-first.view[10])
  for(let i=0;i<140;i++){
    update(null,route,8)
    if(tiles.complete)break
  }
  assert(tiles.stats.covered&&tiles.stats.lensReady,'Incomplete initial cover')
  const runs=[]
  for(const log of routes){
    phase=log.mode
    const rows=[]
    let warmReady=null
    for(frame=-log.warm;frame<0;frame++){
      const row=update(log.frames[0],log,quota)
      if(row.ready)warmReady??=frame+log.warm+1
    }
    for(frame=0;frame<log.frames.length;frame++)rows.push(update(log.frames[frame],log,quota))
    const jobs=requests.filter(r=>r.phase===phase)
    const misses=rows.filter(r=>!r.metres||r.metres>r.required)
    const summary={policy,quota,phase,warmReady,misses:misses.length,
      first:rows.find(r=>r.ready)?.frame??null,blocked:misses.filter(r=>r.raw===-2&&r.target!==-2).length,
      uncovered:rows.filter(r=>!r.covered).length,jobs:jobs.length,repeats:jobs.filter(r=>r.repeat).length,
      fine:jobs.filter(r=>r.key.startsWith('-2:')).length,remaining:rows.at(-1).wanted,
      peakMiB:Math.ceil(Math.max(...rows.map(r=>r.gpuBytes))/1048576)}
    runs.push({summary,rows,jobs})
    console.log(JSON.stringify(summary))
  }
  tiles.dispose()
  scene.dispose()
  gpu.dispose()
  return runs
}
const runs=[]
for(const quota of quotas)for(const policy of Object.keys(factories))runs.push(...replay(policy,quota))
writeFileSync(file,JSON.stringify({runs,applied,uniquePackets:cache.size,
  limits:'Matched camera, route and release WASM grids. Simulated FIFO completions per render interval. Launch is settled over the original offset with the first street lens. No excavation, renderer costs, worker contention or timing claims. A missing-key position of -2 is already in flight and -1 is absent.'}),{flag:'wx'})
