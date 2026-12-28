import test from 'node:test'
import assert from 'node:assert/strict'
import { planRoute } from './route-plan.mjs'
import { routeSummary,matchRoutes } from './route.mjs'
import { pictureDelta } from './route-compare.mjs'

function context(){
  const base={east:[-4000,4000],south:[-4000,4000],biomes:new Float32Array(32),soils:new Uint8Array(48)}
  for(let i=0;i<4;i++){
    base.biomes[i*8+5]=.75
    base.soils[i*12+6]=153
  }
  return {sounding:{base},soundingAt:()=>100}
}

test('plans by mature tree density and real wind-blown sand, rejects barren ground',()=>{
  const c=context()
  const plants=[{trees:[-1120,0,-2440,12,0,0,0,0,-640,0,-2440,1,0,0,0,0]}]
  const options={site:'forest',steps:120,speed:160,rate:30}
  const forest=planRoute(options,c,plants)
  assert.equal(forest.evidence.roots,1)
  assert.ok(Math.abs(forest.x+1120)<=28)
  assert.equal(forest.length,640)
  assert.throws(()=>planRoute(options,c,[{trees:[]}]),/tree corridor/)
  options.site='dune'
  const dune=planRoute(options,c)
  assert.ok(Math.abs(dune.evidence.sand-.6)<1e-6)
  assert.ok(Math.abs(dune.evidence.desert-.75)<1e-6)
  c.sounding.base.soils.fill(0)
  assert.throws(()=>planRoute(options,c),/sand/)
})

test('city corridor approaches an occupied ward from the yard and clears swept roofs',()=>{
  const c=context()
  c.sounding.site={districts:[{x:0,z:0,kind:'yards',halfX:150,halfZ:150}],
    capital:{wards:[[480,0,32,32,100,0,1,0,0,1]]}}
  c.readers={address:()=>[0,0,16,16,70]}
  const city=planRoute({site:'city',steps:120,speed:160,rate:30},c,null,path=>{
    const roofs=new Float64Array(path.length).fill(-Infinity)
    roofs[path.length-40]=170
    return {roofs,crossed:1}
  })
  assert.ok(city.x>=0&&city.x<150)
  assert.equal(city.evidence.towers40m,1)
  assert.equal(city.points.at(-40).altitude,205)
  assert.ok(city.points.at(-41).altitude>=202)
})

function recording(){
  const options={site:'dune',steps:4,speed:120,rate:30}
  const route=planRoute(options,context())
  const place=[123,456], mission='dune', output=[1280,720]
  const launch={mission,world:'dune',place,output}
  const t=[20,40,60,80,180]
  const frames=route.points.map((p,i)=>{
    const focus=[p.east,p.south],view=Array(16).fill(0)
    view[2]=-1
    return {index:i,point:i,t:i/30,ms:t[i],began:t[i]-9,cpu:9,dt:i?t[i]-t[i-1]:null,
      focus,offset:focus,altitude:p.altitude,chart:place,theme:'dune',mission,band:'ship',low:true,
      active:true,level:2,dest:2,requested:2,eye:[-61,0,0],view,projection:view,output,render:output,
      range:61,fov:.75,ground:[100],below:100,observer:[p.east-61,116,p.south],cameraHeight:16,
      clearance:16,tiles:{covered:true,focused:true,lensReady:true},whole:true,lighting:true,activeMeshes:30,calls:41}
  })
  return {...options,route,frames,timed:true,mode:'timed',launch,origin:{time:0,place},
    ready:1,whole:1,done:true,errors:[],shots:[]}
}

test('retains stalls and incomplete frames, uses real time distinct from simulation time',()=>{
  const log=recording()
  log.frames[2].tiles.focused=false
  log.frames[2].afterActive=0
  routeSummary(log)
  assert.deepEqual(log.errors,[])
  assert.equal(log.timing.elapsed,160)
  assert.equal(log.timing.fps,25)
  assert.equal(log.timing.p95,100)
  assert.equal(log.timing.over50,1)
  assert.equal(log.issues['coarse terrain'],1)
})

test('rejects different scenes, dishonest timing, motion and readback contamination',()=>{
  for(const alter of [
    log=>log.frames[1].view[2]=1,
    log=>log.frames[1].theme='alpine',
    log=>log.frames[2].active=false,
    log=>log.frames[2].activeMeshes=0,
    log=>log.frames[2].calls=0,
    log=>log.frames[3].band='orbit',
    log=>log.frames[3].dt=1,
    log=>log.frames[1].altitude++,
    log=>log.frames[1].t=2,
    log=>log.route.points[2].east+=20,
    log=>log.shots.push({index:0}),
    log=>log.mode='zoom',
    log=>log.frames.forEach(f=>{f.tiles.covered=false}),
  ]){
    const log=recording()
    alter(log)
    routeSummary(log)
    assert.ok(log.errors.length,alter.toString())
    assert.equal(log.timing,undefined)
  }
})

test('matched runs permit different timings but require the same actual lens and course',()=>{
  const a=recording(),b=recording()
  b.frames[4].ms+=100
  b.frames[4].began+=100
  b.frames[4].dt+=100
  routeSummary(a)
  routeSummary(b)
  assert.deepEqual(matchRoutes(a,b),[])
  b.frames[4].eye[1]++
  assert.ok(matchRoutes(a,b).length)
  b.frames[4].eye[1]--
  b.route.points[0].altitude++
  assert.ok(matchRoutes(a,b).length)
})

test('zoom holds time and the craft while the exterior lens reverses',()=>{
  const log=recording()
  log.mode='zoom'
  const anchor=log.frames[2]
  for(const [i,level] of [2,2.55,1.8,2.55,2].entries()){
    const u=Math.min(1,(level-1.21)/.79)
    const range=level<2?61*.335**((2-level)/.28):61*(5800/61)**(level-2)
    Object.assign(log.frames[i],{t:0,point:2,focus:anchor.focus,offset:anchor.offset,level,
      requested:level,dest:level,range,fov:1.08-.33*u*u*(3-2*u),eye:[-range,0,0]})
  }
  routeSummary(log)
  assert.deepEqual(log.errors,[])
  log.frames[1].requested=2
  routeSummary(log)
  assert.ok(log.errors.some(e=>e.includes('zoom sequence')))
  assert.equal(log.timing,undefined)
})

test('matched motion cancels without hiding a new dark block or a constant bias',()=>{
  const fill=n=>Buffer.alloc(32*16*3,n)
  const before={a:fill(20),b:fill(20)}
  const a=fill(110),b=fill(110)
  const same=pictureDelta(a,b,32,16,before)
  assert.equal(same.temporal,0)
  assert.ok(same.controlMotion>0)
  const biased=pictureDelta(a,fill(130),32,16,{a:fill(20),b:fill(40)})
  assert.ok(biased.mae>0)
  assert.equal(biased.temporal,0)
  for(let row=0;row<16;row++)b.fill(0,(row*32+16)*3,(row+1)*32*3)
  const drop=pictureDelta(a,b,32,16,before)
  assert.equal(drop.temporal,55/255)
  assert.deepEqual(drop.gapLocation,[16,0])
  assert.equal(drop.dark,.5)
  assert.equal(pictureDelta(a,b,32,16).temporal,null)
})
