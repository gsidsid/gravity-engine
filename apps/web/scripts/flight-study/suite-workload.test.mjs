import test from 'node:test'
import assert from 'node:assert/strict'
import {availability,clockMark,clockRange} from './suite-capacity.mjs'
import {compareLoads,calibrateModel,observed,capture,browserSignal,report,pressureRounds,pressureGate,uncertainPressure,alignedObservation} from './suite-workload.mjs'

const at=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)

test('idle control subtracts its own process work, rejects counter resets and missing CPU ticks',()=>{
  const a={n:4,busy:1000,idle:5000},b={n:4,busy:2150,idle:7850}
  at(availability(a,b,150,1000).otherCores,1)
  at(availability(a,b,150,1000).busyFraction,.25)
  for(const bad of [{n:3},{busy:800},{idle:4500},{idle:16000}])
    assert.equal(availability(a,{...b,...bad},150,1000),null)
})
function sample(i){
  return {fromEpochMs:1000*i,toEpochMs:1000*i+1000,elapsedMs:1000,
    coverage:{runner:4,external:24,rootSeen:[true,true],resets:0,malformed:[0,0],quantumMs:10,
      joins:0,exits:0,reparents:0,unassigned:0},probeMs:[10,10],warnings:[null,null],
    runnerCpuMs:2000,externalCpuMs:100*i,system:{cpus:4,idleMs:1700,busyMs:2300}}
}
test('only the overlap counts, including intervals that cross a sample boundary',()=>{
  const w=observed({samples:[0,1,2].map(sample)},500,2500,40)
  assert.equal(w.partial,false)
  at(w.coverage,1);at(w.runnerCores,2);at(w.otherCores,.1);at(w.processMsPerFrame,100)
  at(w.busyCores,2.3);at(w.boundaryFraction,.5)
  assert.equal(observed({samples:[sample(0),sample(0)]},0,1000,40),null)
})
test('partial, quantized, late or missing process samples can never be interpreted as idle',()=>{
  for(const mutate of [s=>s.coverage.quantumMs=1000,s=>s.externalCpuMs=null,s=>s.probeMs=[365,5],
      s=>s.coverage.runner=1,s=>s.coverage.rootSeen[0]=false,s=>s.coverage.resets=2]){
    const s=sample(1);mutate(s)
    const v=observed({samples:[sample(0),s]},0,2000,60)
    assert.ok(v.partial)
    assert.equal(v.otherCores,null);assert.equal(v.processMsPerFrame,null)
    assert.equal(v.coverage,.5)
  }
})
function anchor(start){
  return {points:Array.from({length:7},()=>({threadMs:9,wallMs:10})),rate:100,scheduledRate:111,cores:4,
    available:{busyFraction:.1,otherCores:.4,coverage:1},checksum:77,schedulingRatio:.9,ms:1000,start,end:start+1000}
}
test('CPU snapshots must bracket the measured window and belong to this launch',()=>{
  const ids={buildId:'build',runId:'run',scorerId:'scorer'}
  const host={...ids,started:1,cpus:4}
  const v={...ids,version:'cpu-v1',node:'24',entry:1,before:anchor(2),after:anchor(6000),
    attempts:[anchor(2)],begin:1010,end:5900,watch:{samples:[2,3,4].map(sample)}}
  assert.equal(capture(v,host,2200,4933,64).before.rate,100)
  const current={...v,version:'cpu-v3',closed:5950,reference:{start:7000},watch:{schema:2,samples:[]}}
  assert.equal(capture(current,host,2200,4933,64).after.rate,100)
  for(const change of [{closed:5899},{closed:6001},{closed:null},{reference:{start:6999}},{issue:'browser gone'}])
    assert.throws(()=>capture({...current,...change},host,2200,4933,64))
  for(const change of [{buildId:'other'},{entry:2},{before:anchor(5000)},{after:anchor(5050)},{begin:3000},{end:4600},{attempts:[]}]){
    assert.throws(()=>capture({...v,...change},host,2200,4933,64))
  }
})
test('browser references require the same renderer, CPU workload, visibility and pixel checks',()=>{
  const points=Array.from({length:6},()=>['light','fragment','vertex'].map((kind,j)=>({kind,wallMs:j+2}))).flat()
  const a={status:'ok',version:'browser-v1',
    cpu:{checksum:123,status:'ok',visibility:'visible',points:Array.from({length:7},()=>({wallMs:2.5}))},
    gpu:{renderer:'GPU',status:'ok',visibility:'visible',width:640,height:384,passes:8,rounds:48,grid:128,points}}
  assert.equal(browserSignal(a,123,'GPU').vertex,4)
  assert.equal(browserSignal(a,123,'other'),null)
  assert.equal(browserSignal(a,321,'GPU'),null)
  a.gpu.points[6].actual=[0,0,0]
  assert.equal(browserSignal(a,123,'GPU'),null)
})
function placebo(){
  return Array.from({length:12},(_,i)=>{
    const busy=[.06,.21,.19,.26][i%4]
    const load={cores:6,before:{busy,rate:100,scheduling:1},after:{busy,rate:100,scheduling:1},
      during:{otherCores:6*busy},loadShift:0}
    return {arm:'ABBA'[i%4],key:String(i),buildId:'one',load,ms:20*Math.exp(.9*busy)}
  })
}
test('fixed correction fitted only on identical builds predicts untouched rounds and restores a known cost',()=>{
  const control=placebo(),k=calibrateModel(control)
  assert.equal(k.model.predictor,'baseline');at(k.model.beta,.9)
  const test=placebo().slice(0,4)
  for(const row of test)if(row.arm==='B'){row.ms*=.75;row.buildId='two'}
  const paired=compareLoads(test,k)
  at(paired.adjusted,.75)
  assert.equal(paired.paired,false)
  assert.ok(Math.abs(paired.relative-.75)>.01)
  assert.equal(paired.pairs.length,2)
  test[1].load.before.busy=.98
  assert.equal(compareLoads(test,k).adjusted,null)
})
test('no correction from a placebo without variation, a reversed effect, a duplicate or an unstable last quartet',()=>{
  for(const change of [
    r=>r.forEach(a=>a.ms=20),r=>r.forEach(a=>a.ms=1000/a.ms),r=>r[4].buildId='two',
    r=>r[4].key='3',r=>r[2].load=null,r=>r.slice(8).forEach(a=>a.ms=20),
    r=>r.forEach(a=>a.load.before.busy=.1),r=>r.splice(4,4)
  ]){
    const rows=placebo();change(rows)
    assert.ok(!calibrateModel(rows).model)
  }
})
test('all four runs remain when pressure changes, and motion gets a separate index',()=>{
  const rows=placebo().slice(0,4)
  for(const r of rows){
    r.ms=20;r.load.before.busy=.05;r.load.after.busy=.06;r.load.during.otherCores=.3
    r.moving=r.arm==='A'?2:20
  }
  const p=compareLoads(rows)
  assert.equal(p.paired,true);at(p.relative,1);at(p.movement,.1)
  rows[3].load.during.otherCores=2
  const q=compareLoads(rows);assert.equal(q.paired,false)
  rows[3].load=null
  const noisy=compareLoads(rows)
  assert.equal(noisy.paired,false);at(noisy.relative,1)
  assert.match(report({kind:'live',current:true,cells:[{pairing:noisy,rows,pass:0}]}),/Motion interval index 10.0/)
})

test('pressure exclusions apply to a whole quartet and are independent of either outcome',()=>{
  const rows=placebo()
  for(const r of rows){
    r.load.before.busy=.03;r.load.after.busy=.04;r.load.during.otherCores=.4
  }
  rows[5].load.before.rate=180
  rows[11].load.during.partial=true
  const a=pressureRounds(rows)
  assert.deepEqual(a.map(q=>q.reasons),[[],['different before CPU rates'],['missing pressure sample']])
  for(const r of rows)r.ms=r.arm==='A'?1:2000
  assert.deepEqual(pressureRounds(rows),a)
  assert.deepEqual(pressureRounds(rows.slice(0,3))[0].reasons,['incomplete order'])
})

test('Chromium counters need stable owners and complete system ticks',()=>{
  const a=sample(0)
  a.coverage={method:'chromium',runner:6,stableRenderer:3,stableBrowser:1,stableGraphics:1,joins:0,exits:0,reparents:0,unassigned:0,resets:0}
  a.parts={graphics:900,renderer:500,node:10,other:40,browser:550}
  a.externalCpuMs=a.residualMs=300
  const run=x=>observed({schema:2,samples:[x]},0,1000,30)
  const q=run(a)
  assert.equal(q.partial,false);assert.equal(q.coarse,true)
  assert.equal(q.otherCores,.3);assert.equal(q.roleCores.graphics,.9)
  const join=structuredClone(a)
  join.coverage.joins=1
  assert.equal(run(join).partial,true)
  join.coverage.joinedMs=25
  assert.equal(run(join).partial,false)
  at(run(join).otherMinimum,.275)
  join.coverage.joinedMs=81
  assert.equal(run(join).partial,true)
  for(const change of [x=>x.parts.node++,x=>x.residualMs++,x=>x.coverage.exits++,
    x=>x.coverage.stableRenderer=0,x=>x.system.idleMs=0,x=>x.issue='missing process'])
  {const b=structuredClone(a);change(b);assert.equal(run(b).partial,true)}
  const hidden=sample(0)
  hidden.runnerCpuMs=40
  assert.equal(observed({samples:[hidden]},0,1000,30).partial,true)
})
test('both ends of a new service CPU bound must clear the paired-load margin',()=>{
  const rows=placebo().slice(0,4)
  for(const r of rows){
    r.load.before.busy=.02;r.load.after.busy=.04;r.load.during.otherCores=.72
  }
  rows[0].load.during.otherCores=.14
  assert.equal(compareLoads(rows).paired,true)
  rows[0].load.during.otherMinimum=.11
  assert.equal(compareLoads(rows).paired,false)
  rows.reverse()
  assert.equal(compareLoads(rows).paired,false)
})

function threeCore(start,other=180,joined=0){
  return {fromEpochMs:start,toEpochMs:start+600,elapsedMs:600,probeMs:[1,1],
    coverage:{method:'chromium',runner:3,stableRenderer:1,stableBrowser:1,stableGraphics:1,
      joins:+!!joined,joinedMs:joined,exits:0,resets:0,reparents:0,unassigned:0},
    parts:{browser:100,graphics:100,renderer:680,other:0,node:20},runnerCpuMs:900,
    system:{cpus:3,busyMs:900+other,idleMs:900-other},residualMs:other,externalCpuMs:other}
}

function aligned(step=0){
  const stamps=t=>[t,t+3,t+6].map(sent=>({sent,received:sent+1,origin:1250,at:sent-250+.5}))
  const samples=[300,900,1500,2100,2700].map(v=>({...threeCore(v),fromMonoMs:v,toMonoMs:v+600,
    fromEpochMs:v+1000+(v>900?step:0),toEpochMs:v+1600+(v>=900?step:0)}))
  return {entry:1,version:'cpu-v4',node:'24',runId:'q',buildId:'r',scorerId:'s',
    attempts:[anchor(2)],before:anchor(2),after:anchor(6000),begin:1100,end:5100,closed:5200,
    beginMono:200,endMono:3500,bridge:{before:stamps(410),after:stamps(3000)},watch:{schema:2,samples}}
}
test('VM clock corrections in either direction do not relocate CPU work to a different camera',async()=>{
  let t=409
  const marks=await clockMark({evaluate:()=>[1250,t-250+.5]},()=>++t)
  assert.equal(marks.length,3)
  const w=aligned(),host={cpus:4,started:1,runId:'q',buildId:'r',scorerId:'s'}
  const synced=(v)=>alignedObservation(v,1250,1650,3850,66)
  const ref=synced(w)
  assert.equal(ref.partial,false)
  assert.equal(ref.clock.radiusMs,.75)
  at(ref.otherCores,.3)
  for(const step of [-830,-140,140,3200]){
    const v=aligned(step)
    assert.equal(observed(v.watch,1650,3850,66),null)
    const m=synced(v)
    assert.equal(m.clock.largestStepMs,Math.abs(step))
    assert.deepEqual({...m,clock:null},{...ref,clock:null})
    for(const p of [v.before,v.after]){p.cores=3;p.available.otherCores=.3}
    v.attempts=[v.before]
    assert.deepEqual(capture(v,{...host,cpus:3},1650,3850,66,null,1250).during,m)
  }
})
test('no bridge from wall time, mismatched origins, uncertain readings, incomplete counters or a changed monotonic timer',()=>{
  for(const mutate of [v=>delete v.bridge,v=>v.bridge.before.pop(),v=>v.bridge.before[0].origin++,
    v=>v.bridge.after[2].at+=30,v=>v.bridge.after[0].received=4000,
    v=>v.bridge.before[1].sent-=3,v=>v.watch.samples[1].toMonoMs-=.5,
    v=>delete v.watch.samples[0].fromMonoMs,
    v=>{for(const p of v.bridge.before.concat(v.bridge.after)){p.received+=9;p.sent-=9}}]){
    const v=aligned();mutate(v)
    assert.throws(()=>alignedObservation(v,1250,1650,3850,66))
  }
  assert.throws(()=>clockRange(aligned(),1250,1350,3850))
  assert.throws(()=>clockRange(aligned(),1250,1650,4100))
  const broken=aligned()
  broken.watch.samples[1].issue='missing'
  const m=alignedObservation(broken,1250,1650,3850,66)
  assert.equal(m.partial,true);assert.equal(m.runnerCores,null)
})
test('a short 3-vCPU slice keeps its point estimate but cannot presume uniform competing work',()=>{
  const slice=(a,b)=>observed({schema:2,samples:[threeCore(0)]},a,b,8)
  const r=slice(225,375)
  at(r.otherCores,.3);at(r.otherMinimum,0);at(r.otherMaximum,1.2)
  at(r.coverage,1);at(r.boundaryFraction,1)
  const loads=placebo().slice(0,4).map(()=>({cores:3,before:{busy:.03,rate:45,scheduling:1},
    after:{busy:.04,rate:46,scheduling:1},during:slice(0,600)}))
  assert.deepEqual(pressureGate(loads),[])
  loads[1].during=r
  assert.deepEqual(pressureGate(loads),[uncertainPressure])
  loads.reverse()
  assert.deepEqual(pressureGate(loads),[uncertainPressure])
  loads[2].during=slice(0,580)
  assert.deepEqual(pressureGate(loads),[])
  loads[2].during=observed({schema:2,samples:[threeCore(0,780)]},0,580,8)
  assert.deepEqual(pressureGate(loads),['high competing load','different load in paired orders'])
})
test('both boundaries, new services and uncovered time contribute to uncertainty',()=>{
  const watch={schema:2,samples:[threeCore(0,180,10),threeCore(620,180),threeCore(1220,180)]}
  const r=observed(watch,30,1790,60)
  assert.equal(r.partial,false)
  at(r.otherCores,.3)
  // End samples may each spend 90 ms outside the cell. All 20 ms of
  // missing coverage can be busy on three CPUs. The join costs up to 10.
  at(r.otherMinimum,(90+180+90-10)/1760)
  at(r.otherMaximum,(180*3+20*3)/1760)
  watch.samples[1].system.cpus=4
  assert.equal(observed(watch,30,1790,60).partial,true)
})
