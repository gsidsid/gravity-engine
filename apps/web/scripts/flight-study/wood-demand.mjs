// Node 24, release src/pkg. wood-demand.mjs ROUTE_DIRECTORY NEW.json
// Exercise the real woods allocator and survey in a NullEngine. No image,
// GPU or timing claims. --service --backlog uses real immutable packets,
// with a second pass through production when the live arm exists.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {registerHooks,stripTypeScriptTypes} from 'node:module'
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js'
import {Mesh} from '@babylonjs/core/Meshes/mesh.js'
import {Scene} from '@babylonjs/core/scene.js'
import {Matrix} from '@babylonjs/core/Maths/math.vector.js'
import {initSync,landscape_share,ground_seat} from '../../src/pkg/gravity.js'
import {goTo} from '../../src/sandbox/simulation/body.ts'
import {worldFor} from '../../src/sandbox/simulation/worlds.ts'
import {initialSurvey,launchParameters} from '../../src/sandbox/simulation/launch.ts'
import {seating,unpack,unseat} from '../../src/sandbox/simulation/survey.ts'
import {grid} from '../../src/sandbox/land/field.ts'
import {groundOf} from '../../src/sandbox/land/groundwork.ts'
import {scatter} from '../../src/sandbox/land/scatter.ts'
import {look} from '../../src/sandbox/view/detail.ts'
import {frameEdges,misses,ahead,turn} from '../../src/sandbox/genesis/order.ts'
import {branchSurvey} from '../../src/sandbox/genesis/branchSurvey.ts'
import {pack} from '../../src/sandbox/genesis/far.ts'

const [dir,out]=process.argv.slice(2)
assert.ok(dir&&out)
const read=name=>JSON.parse(readFileSync(join(dir,name+'.json')))
const service=process.argv.includes('--service')?await import('./wood-service.mjs'):null
const traffic=service&&!existsSync(join(dir,'wood.json'))?null:read('wood')
const routes=(traffic?['timed','zoom']:['pictures','zoomPictures']).map(read)
if(traffic)assert.deepEqual(traffic.errors,[])
for(const route of routes)assert.ok(route.query==='forest&day=7'&&route.frames.length===route.steps+1&&!route.errors.length)
initSync({module:readFileSync('src/pkg/gravity_bg.wasm')})
const {setup}=launchParameters('flight='+routes[0].query)
const world=worldFor(setup),key=JSON.stringify(world),at=initialSurvey(setup)
goTo(world)
const land=groundOf(world,unpack(landscape_share(key,0,1,...at)),at)
const {step,half,rows}=seating
land.seat={step,...unseat(ground_seat(key,step/8,half,0,rows,...at))}
const {patches}=scatter(land,grid(land).climate)
assert.ok(patches.length)
// Fail on drift. Instrument this process only. The sole treatment changes
// which misses enter ask(), preserving all resident protection in survey().
let native=false
const hooks=registerHooks({
  resolve(name,context,next){
    if(context.parentURL?.includes('/src/sandbox/')){
      if(name.startsWith('@babylonjs/core/')&&!name.endsWith('.js'))name+='.js'
      if(/^\.\.?\//.test(name)&&!/\.(ts|json)$/.test(name))name+='.ts'
    }
    return next(name,context)
  },
  load(url,context,next){
    if(!url.endsWith('/genesis/woods.ts'))return next(url,context)
    let code=readFileSync(new URL(url),'utf8')
    native=code.includes('approach.at(latest)')
    if(native)code=code.replace('approach.at(latest)','(globalThis.__woodDemand.live ? approach.at(latest) : undefined)')
    const add=(text,extra)=>{
      assert.equal(code.split(text).length,2,text)
      code=code.replace(text,extra+text)
    }
    add('const tree = treeOf(id), cached','if (!globalThis.__woodDemand.allow(id)) continue\n        ')
    add('wanted = selection.ids','globalThis.__woodDemand.survey(selection,eye)\n    ')
    if(service)add('ask()\n  }\n  const hidden',
      'wanted = globalThis.__woodDemand.priority({wanted,latest,eye,branching,asked,near,packets,treeOf,read,keep,strips})\n    ')
    if(service)add('sorting = passage(now, requested)',
      'globalThis.__woodDemand.flight.post(now, requested, scene.activeCamera?.globalPosition)\n    ')
    add('meshes: rings.map','ledger: { all, near, branching, get shown(){return branches}, retry(){cursor=0;ask()} },\n    ')
    return {shortCircuit:true,format:'module',source:stripTypeScriptTypes(code)}
  },
})
const {woods}=await import('../../src/sandbox/genesis/woods.ts')
hooks.deregister()
function pose(f){
  const {observer:[x,y,z],view,projection,fov,output}=f
  const matrix=Matrix.FromArray(view).multiply(Matrix.FromArray(projection)),edges=frameEdges(matrix.m)
  assert.ok(edges&&f.survey===0)
  const cone=Math.atan(Math.tan(fov/2)*Math.hypot(1,output[0]/output[1]))
  const gaze={x:-view[2],y:-view[6],z:-view[10]}
  return {x,y,z,edges,cone,gaze,matrix,fov,height:output[1],local:{x:f.eye[0],y:f.eye[1],z:f.eye[2]}}
}

// Same per-tree spatial guard as the card order worker. Swept version
// includes the whole approach segment, not just its projected endpoint.
function possible(id,eye,lead,current=false){
  const trees=patches[Math.floor(id/65536)].trees,i=(id%65536)*8
  const h=trees[i+3],x=trees[i]-eye.x,y=trees[i+1]+.5*h-eye.y,z=trees[i+2]-eye.z
  const r=2.5*h+48
  if(current)return !misses(eye.edges,x,y,z,r)
  const pad=r+(eye.travel??ahead)+(eye.swing??turn)*Math.sqrt(x*x+y*y+z*z)
  if(!eye.edges)return true
  if(!lead)return !misses(eye.edges,x,y,z,pad)
  for(let k=0;k<12;k+=3){
    const a=eye.edges[k],b=eye.edges[k+1],c=eye.edges[k+2]
    if(a*x+b*y+c*z+Math.max(0,-a*lead.x-b*lead.y-c*lead.z)<-pad)return false
  }
  return true
}
const shape=pack({species:1,x:13,z:-71,seed:.37,height:9},4101)
function trial(eyes,budgets,policy,baseline){
  const priority=service?.experiment(policy)
  const engine=new NullEngine(),scene=new Scene(engine)
  engine.createRawTexture2DArray=(data,w,h,layers,...options)=>engine.createRawTexture(data,w,h,...options)
  const jobs=new Map(),pending=[],orders=[]
  const events=[],details=[]
  let query,eye,lead,selection,steady,index=0,posts=0,bodies=0,limbs=0,deferred=0
  scene.getFrameId=()=>index
  const camera={mode:0,get globalPosition(){return eye.local},getViewMatrix(){},getProjectionMatrix(){},getTransformationMatrix:()=>eye.matrix}
  Object.defineProperty(scene,'activeCamera',{configurable:true,get:()=>camera})
  const labels=new Map()
  const mat={setTexture(k,t){labels.set(t.getInternalTexture(),k);return this}}
  engine.updateTextureData=(tex,data,x,y,w,h)=>{
    if(labels.get(tex)==='bodies')bodies+=w/18
    if(labels.get(tex)==='limbs')limbs+=h
  }
  globalThis.Worker=class {
    constructor(url){this.name=url.pathname.split('/').at(-1);jobs.set(this.name,this)}
    postMessage(q){
      if(this.name==='order.worker.ts'){
        if(q.survey)query=branchSurvey(q.trees,q.survey)
        if(q.eye)orders.push(q)
      }
      if(this.name==='far.worker.ts'&&q.trees.length){
        if(priority&&!steady)priority.metrics.farCalls++
        pending.push(q.trees)
        posts+=q.trees.length
      }
    }
    terminate(){}
  }
  const denied=new Set()
  globalThis.__woodDemand={
    live:policy==='live',
    flight:priority?.flight,
    priority:ctx=>priority.admit(ctx,steady),
    survey(next,centre){
      selection=next
      denied.clear()
      if(!service&&policy!=='stock'&&!steady)
        for(const id of next.ids)if(!possible(id,centre,policy==='swept'?lead:undefined))denied.add(id)
    },
    allow(id){
      if(!denied.has(id))return true
      deferred++
      return false
    },
  }
  const canopy=new Mesh('Canopy',scene)
  const view=woods(scene,patches,canopy,mat,()=>mat,4101)
  const {ledger}=view
  const answer=n=>{
    let batches=0
    while(pending.length&&batches<n){
      assert.ok(++batches<512,'Runaway pump')
      const list=pending.shift()
      jobs.get('far.worker.ts').onmessage({data:{ids:list.map(p=>p.id),
        grown:list.map(service?service.packet:p=>p.cached?null:shape),ms:0}})
    }
  }
  const update=()=>{
    look(eye.fov,eye.height)
    view.update(eye.x,eye.y,eye.z,eye.gaze,eye.cone)
    if(steady&&denied.size){
      denied.clear()
      ledger.retry()
    }
  }
  function order(){
    while(orders.length){
      const request=orders.shift()
      lead=request.lead
      const sort=jobs.get('order.worker.ts')
      sort.onmessage({data:query(request.eye,lead)})
      sort.onmessage({data:new Float32Array()})
    }
  }
  function settled(){
    for(const id of selection.ids)assert.ok(ledger.all.of.has(id),'Unfilled body on stop')
    for(const id of ledger.branching)assert.ok(ledger.near.of.has(id),'Unfilled limb on stop')
    assert.equal(view.stats.waiting,0)
  }
  function frame(){
    const present=[]
    for(const id of ledger.all.of.keys())if(possible(id,eye,null,true))present.push(id)
    const branches=[...ledger.shown].filter(id=>possible(id,eye,null,true))
    const sample={present,branches,...service?.coverage(patches,branches,eye)}
    if(!baseline){details.push(sample);return}
    const prior=baseline[index-1],wanted=new Set(selection.ids)
    const count=(stock,now,targets)=>{
      const priorSet=new Set(stock),current=new Set(now)
      const missing=stock.filter(id=>!current.has(id))
      return {stock:stock.length,lost:missing.length,lostSelected:missing.filter(id=>targets.has(id)).length,
        gained:now.filter(id=>!priorSet.has(id)).length}
    }
    const comparison={body:count(prior.present,present,wanted),branch:count(prior.branches,branches,ledger.branching)}
    if(service)for(const key of ['core','close'])comparison[key]=count(prior[key],sample[key],ledger.branching)
    details.push(comparison)
  }
  try{
    steady=true
    eye=eyes[0]
    update();order();answer(Infinity);settled();update()
    posts=bodies=limbs=0
    const prior={...view.stats}
    for(index=1;index<eyes.length;index++){
      const previous=eye
      eye=eyes[index]
      steady=eye.x===previous.x&&eye.y===previous.y&&eye.z===previous.z&&eye.fov===previous.fov&&
        eye.edges.every((v,j)=>v===previous.edges[j])
      update()
      frame()
      order()
      answer(service?budgets[index+1]??0:budgets?.[index]??Infinity)
      events.push({index,posts,bodies,limbs,deferred,pending:pending.length})
    }
    const last=posts,usage={}
    if(service)for(const key of ['atlasWrites','atlasBytes','packetBytes','reused','grown',...(native?['prioritized']:[])])
      usage[key]=view.stats[key]-prior[key]
    steady=true
    update();order();answer(Infinity);settled()
    const aggregate={policy,...events.at(-1),firstStopPosts:posts-last}
    if(service)Object.assign(aggregate,priority.metrics,usage)
    if(baseline)for(const k of service?['body','branch','core','close']:['body','branch']){
      const sum={}
      for(const f of details)for(const [field,n] of Object.entries(f[k]))sum[field]=(sum[field]??0)+n
      aggregate[k]=sum
    }
    return {aggregate,details,events}
  }finally{
    view.dispose()
    delete scene.activeCamera
    scene.dispose()
    engine.dispose()
  }
}

const results=[]
for(const {mode,steps,frames} of routes){
  const eyes=frames.map(pose),batches=Array(steps+1).fill(0)
  let requests=0,hits=0
  for(const b of traffic?.batches??[]){
    if(!b.end||b.end[0]!==mode||b.end[2]||!b.end[1])continue
    batches[b.end[1]]++
    requests+=b.rows.length
    hits+=b.cached?.length??0
  }
  if(!traffic)for(let i=1;i<=steps;i++){
    const d=frames[i].woods.grown-frames[i-1].woods.grown
    assert.ok(d>=0)
    requests+=d
    batches[i]=Math.ceil(d/24)
  }
  assert.ok(requests>0)
  for(const schedule of service?['recorded','paced']:['ideal','recorded']){
    const budget=schedule==='recorded'?batches:schedule==='paced'?batches.map(()=>2):null
    const stock=trial(eyes,budget,'stock')
    const tests=(service?(process.argv.includes('--backlog')?service.backlog:service.policies):['guarded','swept'])
      .map(k=>trial(eyes,budget,k,stock.details))
    if(service&&native&&process.argv.includes('--backlog')){
      const live=trial(eyes,budget,'live',stock.details)
      assert.deepEqual(live.events,tests[0].events,'Production changed admissions')
      assert.deepEqual(live.details,tests[0].details,'Production changed coverage')
      tests.push(live)
    }
    const summary=[stock,...tests].map(t=>t.aggregate)
    if(service)for(const t of summary)console.log(mode,schedule,t.policy,t.posts,t.direct,t.atlasBytes,t.core,t.close)
    else console.log(JSON.stringify({mode,schedule,requests,hits,summary}))
    results.push({mode,schedule,requests,hits,summary,events:[stock.events,...tests.map(t=>t.events)],
      comparisons:tests.map(t=>t.details)})
  }
}
writeFileSync(out,JSON.stringify({results,scope:service?service.methods+'Paced serves two batches per interval. The last pose has no further worker service before stop.':
  'Real regenerated branch survey and logical allocator. Initial pose filled; immediate sort on command. Recorded uses observed far-worker reply counts per frame shifted to after current pose. Packet geometry, main-thread duration, GPU and upload time are not measured. Current visible sets use camera edge planes with conservative 2.5 heights plus 48m padding. Branch membership also requires actual show(). Lost counts are per-identifier per pose against paired stock, not lost pixels. The first stationary update releases all deferred work immediately; completeness checked after replies drain.'},null,2),{flag:'wx'})
