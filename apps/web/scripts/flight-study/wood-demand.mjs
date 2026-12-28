// Node 24, release src/pkg. wood-demand.mjs ROUTE_DIRECTORY NEW.json
// Exercise the real woods allocator and survey in a NullEngine. No image,
// GPU or timing claims. --service --backlog uses real immutable packets,
// with a second pass through production when the live arm exists.
// --express keeps the live priority, selection and retention and varies
// only direct cache service under the same recorded and stressed budgets.
// --corridor compares cold admission against live direct service and tests
// a side turn, a reversal and a stop without changing branch protection.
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
const retention=process.argv.includes('--retention')
const express=process.argv.includes('--express')
const corridor=process.argv.includes('--corridor')?await import('./wood-corridor.mjs'):null
assert.ok(!corridor||!express&&!retention&&!process.argv.includes('--backlog'))
assert.ok(!express||!retention&&!process.argv.includes('--backlog'))
assert.ok(!retention||!process.argv.includes('--backlog'))
const service=retention||express||corridor||process.argv.includes('--service')?await import('./wood-service.mjs'):null
const traffic=service&&!existsSync(join(dir,'wood.json'))?null:read('wood')
const routes=(traffic||(retention||express||corridor)&&existsSync(join(dir,'timed.json'))?['timed','zoom']:['pictures','zoomPictures']).map(read)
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
// Fail on drift. Instrument this process only. Retention tests slot eviction
// and physical capacity separately from reordering and never widen a survey.
let native=false,retained=false,canPromote=false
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
    canPromote=code.includes('function promote(')
    if(canPromote){
      assert.equal(code.split('promote(visible)').length,2)
      code=code.replace('promote(visible)','globalThis.__woodDemand.promote(() => promote(visible))')
    }
    const add=(text,extra)=>{
      assert.equal(code.split(text).length,2,text)
      code=code.replace(text,extra+text)
    }
    if(retention){
      const patch=(text,extra)=>{
        assert.equal(code.split(text).length,2,text)
        code=code.replace(text,extra)
      }
      // Keep the live service order and 1488 requested branch limit even for
      // a bigger store. Also support the earlier d7b95bbe allocator.
      retained=code.includes('const branchRoom = 1536,')
      if(retained){
        add('source?.near.id.length ??','globalThis.__woodDemand.capacity ?? ')
        patch('const shownAt = limbRoom > branchRoom ?',
          'const shownAt = (globalThis.__woodDemand.hold ?? (limbRoom > branchRoom)) ?')
      }else{
        assert.ok(code.includes('const limbRoom = 1536,'))
        add('claim({ dispose: study.stop })',
          'const {capacity:limbRoom,hold}=globalThis.__woodDemand, shownAt=new Int32Array(limbRoom)\n  ')
        patch('limbs: limbRoom - 2 * batch','limbs: 1536 - 2 * batch')
        patch('let oldest = clock','let oldest = 2 * clock')
        patch('const age = s.used[i]\n          if (age >= clock || age > oldest) continue',
          'if (s.used[i] >= clock) continue\n          const age = s.used[i] + (at && hold && shownAt[i] && clock-shownAt[i]<=hold ? clock : 0)\n          if (age > oldest) continue')
        add('s.id[slot] = id','if (at) shownAt[slot] = 0\n    ')
        add('visible.add(id)','shownAt[slot] = clock\n      ')
      }
    }
    add('const tree = treeOf(id), cached','if (!globalThis.__woodDemand.allow(id)) continue\n        ')
    if(corridor)add('asked.set(id, { tree, cached })',
      'if (!cached && !globalThis.__woodDemand.cold(id,branching.has(id))) continue\n        ')
    add('wanted = selection.ids','globalThis.__woodDemand.survey(selection,eye)\n    ')
    if(service)add('ask()\n  }\n  const hidden',
      'wanted = globalThis.__woodDemand.priority({wanted,latest,eye,branching,asked,near,all,packets,treeOf,read,keep,strips})\n    ')
    if(service)add('sorting = passage(now, requested)',
      'globalThis.__woodDemand.flight.post(now, requested, scene.activeCamera?.globalPosition)\n    ')
    add('meshes: rings.map','ledger: { all, near, branching, get shown(){return branches}, retry(){cursor=0;ask()} },\n    ')
    if(corridor)add('get shown(){return branches}','table, shaped, lastShape:shapes.length, ')
    return {shortCircuit:true,format:'module',source:stripTypeScriptTypes(code)}
  },
})
const {woods}=await import('../../src/sandbox/genesis/woods.ts')
hooks.deregister()
if(corridor)assert.ok(native&&canPromote)
function pose(f){
  const {observer:[x,y,z],view,projection,fov,output}=f
  const matrix=Matrix.FromArray(view).multiply(Matrix.FromArray(projection)),edges=frameEdges(matrix.m)
  assert.ok(edges&&f.survey===0)
  const cone=Math.atan(Math.tan(fov/2)*Math.hypot(1,output[0]/output[1]))
  const gaze={x:-view[2],y:-view[6],z:-view[10]}
  // CI31 zoom 7 high-error 16×16 tile at (0,224) on the 480×270 picture.
  // CI37 flight 3 and 4 both peak at (448,160) on the same raster.
  // Remap clip coordinates to that sub-frustum, independent of raster size.
  const centreX=express||corridor?456:8,centreY=express||corridor?168:232
  const tile=matrix.clone(),m=tile.m
  for(let i=0;i<16;i+=4){
    m[i]=(m[i]-(2*centreX/480-1)*m[i+3])*480/16
    m[i+1]=(m[i+1]-(1-2*centreY/270)*m[i+3])*270/16
  }
  return {x,y,z,edges,cone,gaze,matrix,fov,height:output[1],corner:frameEdges(m),local:{x:f.eye[0],y:f.eye[1],z:f.eye[2]}}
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
  const direct=!!corridor||policy==='direct'
  const priority=service?.experiment(retention||direct?'live':policy)
  const engine=new NullEngine(),scene=new Scene(engine)
  engine.createRawTexture2DArray=(data,w,h,layers,...options)=>engine.createRawTexture(data,w,h,...options)
  const jobs=new Map(),pending=[],orders=[]
  const events=[],details=[],identity=[]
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
        if(q.survey){
          if(retention)assert.equal(q.survey.limbs,1488)
          query=branchSurvey(q.trees,q.survey)
        }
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
  let directMs=0,gate,cold=0,coldBody=0,late=0
  globalThis.__woodDemand={
    live:!!corridor||retention||express||policy==='live',
    capacity:policy==='candidate'?undefined:Number(policy.match(/^room(\d+)/)?.[1]??1536),
    hold:policy==='candidate'?undefined:Number(policy.match(/hold(\d+)/)?.[1]??0),
    flight:priority?.flight,
    promote(run){
      if(!direct)return
      const start=performance.now()
      run()
      directMs+=performance.now()-start
      priority.metrics.activeTurns++
      priority.metrics.direct=view.stats.direct
    },
    priority(ctx){
      if(corridor&&policy!=='direct'){
        gate=!steady&&priority.flight.at(ctx.latest)?corridor.admit(policy,ctx,lead):undefined
        if(gate)priority.metrics.activeGates++
      }
      if(direct)return ctx.wanted
      const start=express?performance.now():0
      const sorted=priority.admit(ctx,steady)
      if(express)directMs+=performance.now()-start
      return sorted
    },
    survey(next,centre){
      selection=next
      denied.clear()
      if(!service&&policy!=='stock'&&!steady)
        for(const id of next.ids)if(!possible(id,centre,policy==='swept'?lead:undefined))denied.add(id)
    },
    allow(id){
      if(corridor)return true
      if(!denied.has(id))return true
      deferred++
      return false
    },
    cold(id,branch){
      if(!steady&&gate&&!gate(id)){
        denied.add(id)
        deferred++
        return false
      }
      cold++
      if(!branch)coldBody++
      return true
    },
  }
  if(corridor)priority.metrics.activeGates=0
  const canopy=new Mesh('Canopy',scene)
  const view=woods(scene,patches,canopy,mat,()=>mat,4101)
  const {ledger}=view
  if(retention)assert.equal(ledger.near.id.length,globalThis.__woodDemand.capacity??2048)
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
    if(corridor)late=corridor.late(ledger,eye,index,sample.core)
    if(express&&(direct||policy==='express192')){
      identity.push({slots:ledger.near.id.slice(),shown:Uint32Array.from(ledger.shown)})
    }
    if(retention||express||corridor){
      sample.corner=branches.filter(id=>{
        const a=patches[id>>>16].trees,i=(id&65535)*8,h=a[i+3]
        return !misses(eye.corner,a[i]-eye.x,a[i+1]+.5*h-eye.y,a[i+2]-eye.z,.75*h)
      })
    }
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
    if(retention||express||corridor)comparison.corner=count(prior.corner,sample.corner,ledger.branching)
    details.push(comparison)
  }
  try{
    steady=true
    eye=eyes[0]
    update();order();answer(Infinity);settled();update()
    posts=bodies=limbs=cold=coldBody=0
    const prior={...view.stats}
    for(index=1;index<eyes.length;index++){
      const before=express?{...view.stats,direct:priority.metrics.direct}:null
      directMs=0
      const previous=eye
      eye=eyes[index]
      steady=eye.x===previous.x&&eye.y===previous.y&&eye.z===previous.z&&eye.fov===previous.fov&&
        eye.edges.every((v,j)=>v===previous.edges[j])
      update()
      frame()
      const shown=ledger.shown.size
      order()
      answer(service?budgets[index+1]??0:budgets?.[index]??Infinity)
      events.push({index,posts,bodies,limbs,deferred,pending:pending.length,
        ...(corridor?{cold,coldBody,shown,late,triangles:view.stats.triangles,direct:priority.metrics.direct}:{}),
        ...(express?{shown,triangles:view.stats.triangles,directMs,direct:priority.metrics.direct-before.direct,
          bytes:view.stats.atlasBytes-before.atlasBytes,writes:view.stats.atlasWrites-before.atlasWrites}:{}),
        ...(retention?{shown:ledger.shown.size,triangles:view.stats.triangles,resident:ledger.near.of.size}:{})})
    }
    const last=posts,lastCold=cold,usage={}
    if(service)for(const key of ['atlasWrites','atlasBytes','packetBytes','reused','grown',...(native?['prioritized']:[])])
      usage[key]=view.stats[key]-prior[key]
    steady=true
    update();order();answer(Infinity);settled()
    const aggregate={policy,...events.at(-1),firstStopPosts:posts-last}
    if(corridor)Object.assign(aggregate,{stopCold:cold-lastCold,totalCold:cold,
      totalLate:events.reduce((sum,row)=>sum+row.late,0)})
    if(service)Object.assign(aggregate,priority.metrics,usage)
    if(express){
      const peak=k=>Math.max(...events.map(e=>e[k]))
      const cpu=events.map(e=>e.directMs).sort((a,b)=>a-b)
      Object.assign(aggregate,{peakDirect:peak('direct'),peakBytes:peak('bytes'),peakWrites:peak('writes'),
        peakCpu:peak('directMs'),p95Cpu:cpu[Math.ceil(.95*cpu.length)-1]})
    }
    if(baseline)for(const k of service?['body','branch','core','close',...(retention||express||corridor?['corner']:[])]:['body','branch']){
      const sum={}
      for(const f of details)for(const [field,n] of Object.entries(f[k]))sum[field]=(sum[field]??0)+n
      aggregate[k]=sum
    }
    return {aggregate,details,events,identity}
  }finally{
    view.dispose()
    delete scene.activeCamera
    scene.dispose()
    engine.dispose()
  }
}

const results=[]
for(const {mode,steps,frames,cut,source} of corridor?corridor.routes(routes):routes){
  const eyes=frames.map(pose),batches=Array(steps+1).fill(0)
  let requests=0,hits=0
  for(const b of traffic?.batches??[]){
    if(!b.end||b.end[0]!==(source??mode)||b.end[2]||!b.end[1])continue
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
    const stock=trial(eyes,budget,corridor?'direct':'stock')
    const tests=(corridor?corridor.policies:express?service.express:retention?['hold6','room1792','room2048','room1792hold6','room2048hold6']:
      service?(process.argv.includes('--backlog')?service.backlog:service.policies):['guarded','swept'])
      .map(k=>trial(eyes,budget,k,stock.details))
    if(retention&&retained){
      const live=trial(eyes,budget,'candidate',stock.details)
      assert.deepEqual(live.events,tests.at(-1).events,'Different production admissions')
      assert.deepEqual(live.details,tests.at(-1).details,'Different production coverage')
    }
    if(express&&canPromote){
      const live=trial(eyes,budget,'direct',stock.details)
      const expected=tests.find(t=>t.aggregate.policy==='express192')
      const stable=t=>t.events.map(({directMs,...event})=>event)
      assert.deepEqual(stable(live),stable(expected),'Different direct admissions or atlas writes')
      assert.deepEqual(live.details,expected.details,'Different direct coverage')
      assert.deepEqual(live.identity,expected.identity,'Different direct slot occupants or submitted trees')
      for(const k of ['firstStopPosts','farCalls','atlasWrites','atlasBytes','packetBytes','reused','grown','prioritized'])
        assert.equal(live.aggregate[k],expected.aggregate[k],k)
      tests.push(live)
    }
    if(service&&native&&process.argv.includes('--backlog')){
      const live=trial(eyes,budget,'live',stock.details)
      assert.deepEqual(live.events,tests[0].events,'Production changed admissions')
      assert.deepEqual(live.details,tests[0].details,'Production changed coverage')
      tests.push(live)
    }
    const summary=[stock,...tests].map(t=>t.aggregate)
    if(express){
      for(const t of summary)console.log(mode,schedule,t.policy,'direct/turn peak',t.peakDirect,
        'atlas peak',t.peakBytes,t.peakWrites,'CPU p95/max',t.p95Cpu,t.peakCpu)
      if(mode==='pictures')for(const i of [2,3,4,5,6,12]){
        if(i>steps)continue
        console.log(mode,schedule,i,'actual',frames[i].woods.branches,'replay',stock.events[i-1].shown,
          tests.map(t=>{
            const {core,close,corner}=t.details[i-1]
            return t.aggregate.policy+' '+t.events[i-1].shown+' core +'+core.gained+'/-'+core.lost+
              ' close +'+close.gained+'/-'+close.lost+' corner '+corner.stock+' +'+corner.gained+'/-'+corner.lost
          }))
      }
    }
    if(retention&&mode==='zoomPictures')for(const i of [7,8,15,16]){
      console.log(schedule,i,'actual',frames[i].woods.branches,'replay',stock.events[i-1].shown,
        'shown, close +/- and corner +/-',tests.map(t=>{
          const {close,corner}=t.details[i-1]
          return t.aggregate.policy+' '+t.events[i-1].shown+' +'+close.gained+'/-'+close.lost+' +'+corner.gained+'/-'+corner.lost
        }))
    }
    if(corridor)for(const t of summary)console.log(mode,schedule,t.policy,'cold/body/stop/total',t.cold,t.coldBody,
      t.stopCold,t.totalCold,'queued',t.deferred,'late',t.totalLate,t.body,t.branch,t.core,t.close)
    else if(service)for(const t of summary)console.log(mode,schedule,t.policy,t.posts,t.direct,t.atlasBytes,t.core,t.close)
    else console.log(JSON.stringify({mode,schedule,requests,hits,summary}))
    results.push({mode,schedule,requests,hits,summary,cut,...(retention?{candidateVerified:retained}:{}),...(express?{directVerified:canPromote}:{}),events:[stock.events,...tests.map(t=>t.events)],
      comparisons:tests.map(t=>t.details)})
  }
}
writeFileSync(out,JSON.stringify({results,scope:service?service.methods+'Paced serves two batches per interval. The last pose has no further worker service before stop.'+
  (corridor?' '+corridor.methods:'')+
  (express?' Stock keeps the live allocator, priority and 2048 slots. Direct uses cached resident-body branches only. Express uses the projected frame, prefix uses request order. Shown is at draw. Direct, bytes and writes count the following interval. CPU is only Node hook time, with no GL. Corner counts branch spheres of radius 0.75 height intersecting the CI37 flight 16x16 tile at 448,160 on a 480x270 image. It does not establish visibility through other trees.':'')+
  (retention?' Stock uses the live scheduler and 1536 slots. Room changes only physical branch slots. Hold6 deprioritizes victims shown up to six surveys ago. Corner counts branch spheres of radius 0.75 height intersecting the 16x16 tile at 0,224 in 480x270 coordinates. It cannot establish which tree covers any pixel.':''):
  'Real regenerated branch survey and logical allocator. Initial pose filled; immediate sort on command. Recorded uses observed far-worker reply counts per frame shifted to after current pose. Packet geometry, main-thread duration, GPU and upload time are not measured. Current visible sets use camera edge planes with conservative 2.5 heights plus 48m padding. Branch membership also requires actual show(). Lost counts are per-identifier per pose against paired stock, not lost pixels. The first stationary update releases all deferred work immediately; completeness checked after replies drain.'},null,2),{flag:'wx'})
