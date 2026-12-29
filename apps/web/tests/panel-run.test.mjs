// Node 24. Run from apps/web. Set CITY_ARCHIVE_ROOT to a port-packages
// directory and PANEL_REFERENCE to an unchanged copy of motorways.ts to
// replay the actual layouts against a separately supplied baseline.
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {registerHooks} from 'node:module'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js'
import {Frustum} from '@babylonjs/core/Maths/math.frustum.js'

const file=new URL('../src/sandbox/urban/motorways.ts',import.meta.url)
const live=readFileSync(file,'utf8')
function drawing(src){
  const start=src.indexOf('function structures('),end=src.indexOf('/** Six reversible')
  assert(start>0&&end>start)
  return src.slice(start,end)
}
// Keep the scalar loop executable in standalone tests, and verify it is
// literally the supplied original when comparing a particular checkout.
const prior=drawing(live)
  .replace(/^  const trusses = new WeakMap.*\n/m,'')
  .replace(/        \/\/ A deep truss[\s\S]*?(?=        for \(let k = 0; k < n; k\+\+\))/,'')
  .replace(/          const visible = n === 1 \|\| streets.visible\((.*)\)\n          if \(!visible && !record\) continue\n/,
    '          if (n > 1 && !streets.visible($1)) continue\n')
  .replace(/^ +record\?\..*\n/gm,'')
  .replaceAll('if (visible) streets.add','streets.add')
  .replace(/^        if \(record\) trusses.set.*\n/m,'')
assert.doesNotMatch(prior,/PanelRun|tryPanel|\brecord\b/)
const baseline=process.env.PANEL_REFERENCE?drawing(readFileSync(process.env.PANEL_REFERENCE,'utf8')):prior
assert.equal(prior,baseline)
const hooks=registerHooks({
  resolve(name,ctx,next){
    if(ctx.parentURL?.includes('/src/sandbox/')){
      if(name.startsWith('@babylonjs/core/')&&!name.endsWith('.js'))name+='.js'
      if(name.endsWith('.json'))return {...next(name,ctx),importAttributes:{type:'json'}}
      if(/^\.\.?\//.test(name)&&!/\.(ts|js|json)$/.test(name))
        name+=existsSync(new URL(name+'.ts',ctx.parentURL))?'.ts':'/index.ts'
    }
    return next(name,ctx)
  },
  load(url,ctx,next){
    if(url!==file.href)return next(url,ctx)
    // A synthetic junction can independently exercise both opening states.
    const source=(live+'\n'+baseline.replace('function structures(','function scalar(')+'\nexport {structures,scalar}\n')
      .replaceAll('const orbital = expressLoops(', 'const orbital = city.injected ?? expressLoops(')
    return {source,format:'module-typescript',shortCircuit:true}
  },
})
const {structures,scalar}=await import(file.href)
const {Streets}=await import('../src/sandbox/urban/batches.ts')
const {route}=await import('../src/sandbox/urban/motorways/timetable.ts')
const {trusses}=await import('../src/sandbox/urban/motorways/section.ts')
const {Works}=await import('../src/sandbox/port/kit.ts')
const {fall}=await import('../src/sandbox/land/curve.ts')
hooks.deregister()

// Only the three base drawings eligible for runs need their actual bounds.
// All traffic decisions, lift mouths, requests and other LOD choices execute.
function measure(make){
  const work=new Works()
  make(work)
  const p=Float32Array.from(work.g.pos)
  assert.ok(p.length)
  const lo=[Infinity,Infinity,Infinity],hi=lo.map(v=>-v)
  for(let i=0;i<p.length;i++){
    lo[i%3]=Math.min(lo[i%3],p[i])
    hi[i%3]=Math.max(hi[i%3],p[i])
  }
  const [x,y,z]=lo.map((a,i)=>(a+hi[i])*.5)
  const [u,v,w]=lo.map((a,i)=>(hi[i]-a)*.5)
  return {x,y,z,u,v,w,fixtures:true}
}
function camera(x,y,z,angle,fov=.8,rotation=0,tilt=0){
  const eye={x,y,z},xx=Math.cos(rotation),zx=Math.sin(rotation),xz=-zx,zz=xx
  const view=Matrix.LookAtLH(Vector3.Zero(),new Vector3(Math.sin(angle),tilt,Math.cos(angle)),Vector3.Up())
  const projection=Matrix.PerspectiveFovLH(fov,16/9,.16,52000)
  return {eye,xx,xz,zx,zz,ox:-xx*x-zx*z,oy:-y,oz:-xz*x-zz*z,
    planes:Frustum.GetPlanes(view.multiply(projection)),curve:fall(1)}
}
function runner(build,city,paths,theme,count){
  const s=Object.assign(Object.create(Streets.prototype),{
    models:new Map(),placeOne:new Float32Array(16),singleView:true,
  })
  const counters={frames:0,visible:0,add:0,tried:0,accepted:0,additionalBytes:0,rowsReused:0,requests:0,rows:0}
  const allocated=new WeakSet(),requests=[]
  const original=Streets.prototype
  s.part=function(...args){
    const model=original.part.apply(this,args)
    if(!model.bounds&&/^Expressway (girder|lower chord|diagonal web)\/0$/.test(model.key))
      model.bounds=measure(model.make)
    return model
  }
  s.request=(model,distance)=>{
    if(count){requests.push(model.key,distance);counters.requests++}
    return s.sequence%4!==1
  }
  if(count){
    s.visible=function(...args){counters.visible++;return original.visible.apply(this,args)}
    s.add=function(...args){counters.add++;return original.add.apply(this,args)}
    s.tryPanel=function(run,eye){
      counters.tried++
      if(!allocated.has(run)){
        allocated.add(run)
        for(const strip of run.strips)counters.additionalBytes+=strip.rows.buffer.byteLength
      }
      if(!original.tryPanel.call(this,run,eye))return false
      counters.accepted++
      for(const strip of run.strips)counters.rowsReused+=strip.rows.length/16
      return true
    }
  }
  const {draw}=build(paths,city,theme,s)
  function frame(pose,i){
    Object.assign(s,pose)
    s.sequence=i
    s.last=pose.eye
    s.crossing=!!(i&1)
    s.singleView=i%19!==11
    requests.length=0
    for(const p of s.models.values()){
      if(p.count)p.built=true
      p.dirty=false
      p.count=0
      if(i===13)p.built=false // context invalidation
    }
    draw(pose.eye)
    if(count){
      counters.frames++
      for(const p of s.models.values())counters.rows+=p.count/16
    }
  }
  return {models:s.models,frame,counters,requests}
}
function equal(a,b){
  assert.deepEqual(a.requests,b.requests)
  assert.deepEqual([...a.models.keys()],[...b.models.keys()])
  for(const [key,m] of a.models){
    const n=b.models.get(key)
    assert.equal(m.count,n.count,key)
    assert.equal(m.built,n.built,key)
    assert.equal(m.dirty,n.dirty,key)
    assert.ok(Buffer.from(m.data.buffer).equals(Buffer.from(n.data.buffer)),key+' backing storage')
  }
}
function replay(city,paths,theme,poses){
  const a=runner(scalar,city,paths,theme,true),b=runner(structures,city,paths,theme,true)
  for(let i=0;i<poses.length;i++){
    poses[i].change?.()
    if(i%2){b.frame(poses[i],i);a.frame(poses[i],i)}
    else {a.frame(poses[i],i);b.frame(poses[i],i)}
    equal(a,b)
  }
  assert.equal(a.counters.rows,b.counters.rows)
  assert.equal(a.counters.add-b.counters.add,b.counters.rowsReused)
  assert.equal(a.counters.requests,b.counters.requests)
  return {before:a.counters,trial:b.counters}
}

test('every draw row and request survives clipped views, distance switches and changing portal cuts',()=>{
  const opening={hand:1},openings=new Set()
  const injected={draw(){},hosts:new Set(),joins:new Map(),openings}
  const city={wards:[],motorways:[],injected}
  const paths=[]
  for(const [i,length] of [36,279,512,1470,1920].entries()){
    const road=[[-length/2,0,320*i,1,0],[length/2,0,320*i+30,1,0]]
    paths.push({road,x:0,y:0,z:320*i,c:1,s:0,width:50,half:length/2,lifts:i%2===0,...trusses(road)})
    if(i===4)injected.joins.set(road,new Map([[1,opening]]))
  }
  const poses=[]
  for(const distance of [3400,3400,1051,1050,1049,162,161,100,5500]){
    for(const angle of [0,.24,.8,3.14,0]){
      const p=camera(0,0,-distance,angle,.61)
      p.change=()=>{if(openings.has(opening))openings.clear();else openings.add(opening)}
      poses.push(p)
    }
  }
  poses.push(camera(0,0,-4300,0,.8,Math.PI),camera(0,300,-4300,.11,.9,-.4,-.2))
  const {trial}=replay(city,paths,'alpine',poses)
  assert.ok(trial.accepted>0&&trial.accepted<trial.tried)
  assert.ok(trial.requests>0)
})

test('a changed model bound or marginal centre retains the scalar path',async()=>{
  const {PanelRun}=await import('../src/sandbox/urban/panelRun.ts')
  const make=()=>({count:0,built:true,dirty:false,data:new Float32Array(64)})
  const part=make(),run=new PanelRun(2,part,make(),make())
  const m=Float32Array.of(1,0,0,0,0,1,0,0,0,0,1,0,0,0,1600,1)
  run.station(0,0,1600)
  run.record(0,m)
  m[12]=10
  run.record(0,m)
  run.finish()
  const s=Object.assign(Object.create(Streets.prototype),camera(0,0,0,0))
  part.data.set(run.strips[0].rows)
  part.data[2]=-0
  part.data[16+1]=9
  assert.equal(s.tryPanel(run,s.eye),true)
  assert.equal(part.dirty,true)
  assert.ok(Object.is(part.data[2],-0))
  assert.equal(part.data[16+1],0)
  part.count=0
  assert.equal(s.tryPanel(run,{x:0,y:0,z:550}),false)
  part.bounds={x:2,y:1,z:0}
  assert.equal(s.tryPanel(run,s.eye),false)
  assert.equal(part.count,0)
})

function timing(city,paths,theme,poses){
  // Isolate survey/repack only. No counters or GL, no per-frame timer.
  const a=runner(scalar,city,paths,theme,false),b=runner(structures,city,paths,theme,false)
  const sweep=r=>{
    const start=performance.now()
    for(let i=0;i<poses.length;i++)r.frame(poses[i],i)
    return +(performance.now()-start).toFixed(2)
  }
  sweep(a);sweep(b)
  return [a,b,b,a,b,a,a,b].map(r=>({arm:r===a?'before':'trial',ms:sweep(r)}))
}
if(process.env.CITY_ARCHIVE_ROOT){
  const themes=['alpine','badlands','ice'].filter(theme=>existsSync(join(process.env.CITY_ARCHIVE_ROOT,theme,'districts.bin')))
  assert.ok(themes.length,'No districts.bin in CITY_ARCHIVE_ROOT')
  for(const theme of themes)test(theme+' production motorway placement replay',()=>{
    const bytes=gunzipSync(readFileSync(join(process.env.CITY_ARCHIVE_ROOT,theme,'districts.bin')))
    const [version,,,,plan]=JSON.parse(bytes.toString('utf8',4,bytes.readUInt32LE(0)))
    assert.equal(version,1)
    const city=plan.capital,paths=city.motorways.map(road=>route(city,road))
    assert.ok(paths.length)
    const poses=[]
    for(const p of paths.slice().sort((a,b)=>b.length-a.length).slice(0,3)){
      for(let i=0;i<32;i++){
        const d=i<20?6080-i*85:[2700,1600,1400,1050,320,120,60,400,2850,7500,17500,900][i-20]
        const turn=i<20?Math.sin(i*.15)*.19:i===29?Math.PI:0
        const yaw=i<26?0:-.51
        poses.push(camera(p.x+13*i,p.y+60,p.z-d,turn+yaw,i<16?.8:i%2?.45:1.2,yaw,-.025))
      }
    }
    const result=replay(city,paths,theme,poses)
    console.log(JSON.stringify({theme,roads:paths.length,baseline:process.env.PANEL_REFERENCE?'supplied':'inline',
      ...result,times:process.env.PANEL_TIMING?timing(city,paths,theme,poses):undefined}))
    assert.ok(result.trial.accepted>0)
  })
}
