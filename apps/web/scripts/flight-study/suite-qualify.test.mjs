import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {mkdtempSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {programme} from './suite-plan.mjs'
import {scorerIdentity} from './suite-identity.mjs'
import {intervals} from './suite-score.mjs'
import {suiteReport} from './suite-report.mjs'
import {pairPlans,pairFrames,qualification,suiteQualify,tailVeto,workloadGaps,detailSpikes} from './suite-qualify.mjs'

const scorerId=scorerIdentity()
function plan(film=0,rounds=1){
  const arms=[...'ABBA'],site='raise'
  const opts=[programme(site,{steps:8,width:320,warm:8,select:['space-native-0'],film})]
  const entries=Array.from({length:rounds},(_,round)=>arms.map((arm,index)=>({site,arm,index,round,key:[site,round,index,arm].join('-')}))).flat()
  return {schema:2,runId:film?'photo-run':'timed-run',scorerId,entries,opts,arms,rounds,build:'stock',trial:'trial'}
}
test('require two actual crossover campaigns with identical scenario registration',()=>{
  const time=plan()
  assert.doesNotThrow(()=>pairPlans(time,plan(4)))
  for(const mutate of [
    m=>m.entries.pop(),m=>m.arms.reverse()&&m.arms.splice(1,1,'A'),
    m=>m.runId=time.runId,m=>m.schema=1,m=>m.scorerId='0'.repeat(64),
    m=>m.opts[0].steps++,m=>m.opts[0].warm++,m=>m.opts[0].width++,
    m=>m.opts[0].rate++,m=>m.opts[0].query+='&day=8',
    m=>m.opts[0].schedule[0].pass++,m=>m.opts[0].schedule.splice(0,1),
    m=>m.opts[0].aligned=false,m=>m.opts[0].film=0,
  ]){
    const film=plan(4)
    mutate(film)
    assert.throws(()=>pairPlans(time,film))
  }
})

function cell(ms,film){
  const c=plan().opts[0].schedule[0]
  const frames=Array.from({length:9},(_,i)=>({
    i,ms:300+i*ms,dt:i?ms:null,cpu:5,turn:i,time:0,expected:0,seconds:0,
    requested:2,level:2,band:'ship',mode:'track',deck:'flight',seat:0,orbit:0,
    range:60,fov:.72,position:[1160000,0,0],eye:[0,0,60],sun:[1,0,0],
    view:Array(16).fill(1),projection:Array(16).fill(1).with(5,1/Math.tan(.36)),output:[320,180],render:[320,180],
    mapped:true,mapInView:true,
    calls:42,jitter:[.1,.2],phase:film?i:i+9,history:24,ready:true,
    image:film&&i%film===0?'space-native-0-0-'+i+'.png':undefined,
  }))
  return {...c,frames,warm:{frames:10,ms:200,ready:true,phase:31,history:24}}
}
test('match frame registration even between screenshots and allow timing jitter phase only',()=>{
  const timed=cell(30,0),film=cell(40,4)
  assert.doesNotThrow(()=>pairFrames(timed,film,8))
  for(const mutate of [
    r=>r.expected++,r=>r.time++,r=>r.phase++,r=>r.eye[0]+=.003,r=>r.view[1]+=.02,
    r=>r.projection[8]+=.3,r=>r.render[1]++,r=>r.mode='pilot',r=>r.observer=[0,0,0],
  ]){
    const altered=structuredClone(film)
    mutate(altered.frames[3])
    assert.throws(()=>pairFrames(timed,altered,8))
  }
})
test('a single half-second freeze blocks faster qualification even when p95 improves',()=>{
  const a=intervals(Array(64).fill(30)),b=intervals([...Array(63).fill(16),500])
  assert.ok(b.ms<a.ms&&b.p95<a.p95)
  const tails=tailVeto([{arm:'A',costs:a},{arm:'B',costs:b},{arm:'B',costs:a},{arm:'A',costs:a}])
  assert.ok(tails.includes('More intervals above 100 ms'))
  assert.equal(qualification({timing:'faster',visual:['clear'],tails,dense:true}),'regression-risk')
})
test('no qualification from unsampled poses, unresolved images or identical builds',()=>{
  const ok={timing:'faster',visual:['clear','clear'],tails:[],dense:true,repeated:true}
  assert.equal(qualification(ok),'qualified-faster')
  assert.equal(qualification({...ok,repeated:false}),'needs-repeat')
  for(const change of [
    {visual:[]},{dense:false},{timing:'inconclusive'},{warnings:['streaming']},{control:true},
    {visual:['changed','clear']},{visual:['clear','review']},{visual:['invalid']},{issues:['different build']},
  ])assert.notEqual(qualification({...ok,...change}),'qualified-faster')
})

test('same-build workload reports sustained gaps without reacting to isolated or tiny deltas',()=>{
  const frames=Array.from({length:10},()=>({activeMeshes:100,cards:180000,branches:800}))
  const photos=structuredClone(frames)
  photos[0]={activeMeshes:50,cards:90000,branches:400}
  assert.deepEqual(workloadGaps(frames,photos),[])
  photos[5]={activeMeshes:75,cards:135000,branches:600}
  const gaps=workloadGaps(frames,photos)
  assert.deepEqual(gaps.map(g=>g.field),['activeMeshes','cards','branches'])
  assert.ok(gaps.every(g=>g.affected===2&&g.first===0&&g.peak.i===0))
  assert.deepEqual(workloadGaps([{activeMeshes:2}],[{activeMeshes:6}]),[])
  assert.deepEqual(workloadGaps([{activeMeshes:60}],[{activeMeshes:60}]),[])
})

test('severe detail divergence at either endpoint warrants review even with matching streaming duty',()=>{
  const timed=Array.from({length:65},()=>({active:true,low:true,tiles:{metres:2,stale:true},branches:500,cards:180000}))
  const film=structuredClone(timed)
  timed[0].branches=50
  film[64].cards=90000
  film[64].tiles.metres=8
  assert.deepEqual(workloadGaps(timed,film),[])
  const spikes=detailSpikes(timed,film)
  assert.deepEqual(spikes.map(g=>[g.field,g.first,g.affected]),[['cards',64,1],['branches',0,1],['tiles.metres',64,1]])
  assert.deepEqual(spikes[1].peak,{i:0,timed:50,film:500,delta:450})
  assert.deepEqual(detailSpikes(film,timed)[2].peak,{i:64,timed:8,film:2,delta:6})
})

test('ignore tiny populations, dormant globe telemetry, one tile level and submission counts',()=>{
  const a={active:true,low:true,tiles:{metres:2},branches:63,cards:8191,calls:50,activeMeshes:100}
  const b={...a,tiles:{metres:4},branches:0,cards:0,calls:1,activeMeshes:1}
  assert.deepEqual(detailSpikes([a],[b]),[])
  const globe={...a,low:false,branches:900,tiles:{metres:32}}
  assert.deepEqual(detailSpikes([globe],[{...b,low:false}]),[])
  assert.deepEqual(detailSpikes([{}],[{}]),[])
  assert.deepEqual(workloadGaps([{branches:500}],[{}]),[])
  const [gap]=detailSpikes([{branches:500}],[{}])
  assert.equal(gap.affected,0)
  assert.deepEqual(gap.missing,{i:0,timed:500,film:null})
})

const save=(dir,k,x)=>writeFileSync(join(dir,k+'.json'),JSON.stringify(x))
async function data(t,step,rounds=1){
  const sharp=(await import('sharp')).default
  const base=mkdtempSync(join(tmpdir(),'qualification-'))
  t.after(()=>rmSync(base,{recursive:true,force:true}))
  const rgb=Buffer.alloc(320*180*3)
  for(let i=0;i<rgb.length;i+=3)rgb.fill((i%2)?185:82,i,i+3)
  const png=await sharp(rgb,{raw:{width:320,height:180,channels:3}}).png().toBuffer()
  for(const n of [0,step]){
    const root=join(base,n?'photos':'time'),m=plan(n,rounds)
    mkdirSync(root)
    save(root,'manifest',m)
    for(const e of m.entries){
      const dir=join(root,e.key),build=e.arm==='A'?m.build:m.trial
      const started=10000*(e.round*4+e.index)+(n?40000*rounds:0)
      mkdirSync(dir)
      save(dir,'host',{build,buildId:e.arm==='A'?'a'.repeat(64):'b'.repeat(64),scorerId,runId:m.runId,
        options:m.opts[0],cpu:'fixture',platform:'fixture',cpus:4,ram:1024,browser:'fixture',
        started,headed:true,software:false})
      save(dir,'run',{launch:{mission:'raise',sun:[1,0,0],time:0,ms:120,output:[320,180]},device:{renderer:'test',threads:4},
        firstDraw:30,ready:120,files:['space-native-0-0'],done:true,completed:1,issues:[],errors:[],paths:{},end:started+9000})
      const scene=cell(e.arm==='A'?40:30,n)
      save(dir,'space-native-0-0',scene)
      for(const f of scene.frames)if(f.image)writeFileSync(join(dir,f.image),png)
    }
  }
  return {time:join(base,'time'),photos:join(base,'photos')}
}

test('first film launch must not overlap the last timing launch even across different keys',async t=>{
  const {time,photos}=await data(t,1)
  const dir=join(photos,'raise-0-0-A'),host=JSON.parse(readFileSync(join(dir,'host.json')))
  save(dir,'host',{...host,started:39000})
  assert.equal((await suiteQualify(time,photos)).rows[0].status,'needs-repeat')
  save(dir,'host',{...host,started:38999})
  assert.equal(suiteReport(photos).rows[0].status,'diagnostic')
  const row=(await suiteQualify(time,photos)).rows[0]
  assert.equal(row.status,'invalid')
  assert.ok(row.issues.some(s=>s.includes('Overlapping timing raise-0-3-A and film raise-0-0-A')))
})

test('same-build detail divergence holds a clear image for review without comparing counters across builds',async t=>{
  const {time,photos}=await data(t,1)
  const file='space-native-0-0'
  for(const e of plan().entries)for(const root of [time,photos]){
    const dir=join(root,e.key),cell=JSON.parse(readFileSync(join(dir,file+'.json')))
    for(const f of cell.frames)f.branches=e.arm==='A'?500:100
    save(dir,file,cell)
  }
  assert.equal((await suiteQualify(time,photos)).rows[0].status,'needs-repeat')
  const dir=join(time,'raise-0-1-B'),run=JSON.parse(readFileSync(join(dir,file+'.json')))
  run.frames[3].branches=10
  save(dir,file,run)
  const row=(await suiteQualify(time,photos)).rows[0]
  assert.deepEqual(row.visual,['clear'])
  assert.equal(row.status,'review')
  assert.ok(row.warnings.some(s=>s.includes('branches differ by at least 50%')))
  assert.equal(row.workload[1].spikes[0].peak.i,3)
})

test('one pass screens, a null control cannot support a timing claim, altered campaigns fail',async t=>{
  const {time,photos}=await data(t,1)
  assert.equal((await suiteQualify(time,photos)).rows[0].status,'needs-repeat')
  for(const key of ['raise-0-1-B','raise-0-2-B']){
    const dir=join(time,key),host=JSON.parse(readFileSync(join(dir,'host.json')))
    save(dir,'host',{...host,buildId:'a'.repeat(64)})
  }
  const control=suiteReport(time)
  assert.equal(control.rows[0].status,'control')
  assert.equal(control.rows[0].comparison.signal,'faster')
  assert.equal(control.ratio,null)
  const dir=join(time,'raise-0-1-B'),host=JSON.parse(readFileSync(join(dir,'host.json')))
  for(const diff of [{progressDiagnostic:true},{surveyDiagnostic:true},{runId:'other'},{build:'stock'},{started:234}]){
    save(dir,'host',{...host,...diff})
    assert.equal(suiteReport(time).rows[0].status,'invalid')
  }
})

test('fresh scores and exact images qualify only the recorded builds and scorer',async t=>{
  const {time,photos}=await data(t,1,2)
  const run=()=>suiteQualify(time,photos)
  const ok=await run()
  assert.deepEqual(ok.errors,[])
  assert.equal(ok.qualified,true,JSON.stringify(ok.rows))
  assert.deepEqual(ok.coverage,{scheduled:1,qualified:1,frames:18,samples:18})
  const dir=join(photos,'raise-0-2-B'),host=JSON.parse(readFileSync(join(dir,'host.json')))
  for(const delta of [{buildId:'d'.repeat(64)},{scorerId:'e'.repeat(64)},{buildId:null},{build:'stock'}]){
    save(dir,'host',{...host,...delta})
    const report=await run()
    assert.equal(report.qualified,false)
    assert.equal(report.rows[0].status,'invalid')
  }
  save(dir,'host',host)
  // The old summary must never stand in for proof from the current raw PNG.
  writeFileSync(join(dir,'space-native-0-0-2.png'),'broken')
  assert.equal((await run()).rows[0].status,'invalid')
})
test('a short image strip is reported as a sample even if every comparison is exact',async t=>{
  const {time,photos}=await data(t,4)
  const report=await suiteQualify(time,photos)
  assert.equal(report.rows[0].status,'sampled-only')
  assert.equal(report.qualified,false)
  assert.equal(report.coverage.samples,3)
  assert.equal(report.coverage.frames,9)
})

test('historical inventories never turn missing identity into a positive verdict',async t=>{
  const {time,photos}=await data(t,4)
  const dir=join(photos,'raise-0-0-A')
  save(dir,'host',{build:'legacy'})
  const r=await suiteQualify(time,photos,{inspect:true})
  assert.equal(r.inspection[1].identified,false)
  assert.equal(r.inspection[1].current,false)
  assert.equal(r.qualified,false)
  assert.deepEqual(r.rows,[])
  assert.equal(r.inspection[0].runs[0].recordings[0].elapsedMs,320)
})
