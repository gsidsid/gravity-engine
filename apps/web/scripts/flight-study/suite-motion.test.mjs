import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {programme} from './suite-plan.mjs'
import {scorerIdentity} from './suite-identity.mjs'
import {lensMotion,motionMarkdown,motionReport} from './suite-motion.mjs'

function poses(n=8,dt=40){
  return Array.from({length:n+1},(_,i)=>({level:2,output:[1280,720],projection:Array(16).fill(1),
    range:60,dt:i?dt:null}))
}
test('scale uses the actual projection and range, including a stationary lens with moving camera',()=>{
  const f=poses()
  f[1].projection[5]=-2
  f[2].range=30
  f[3].range=120
  f[4].projection[5]=1+1e-8
  f[1].dt=20
  f[8].dt=100
  const r=lensMotion(f)
  assert.deepEqual(r.sequence,['in','hold','out','in','hold','hold','hold','hold'])
  assert.deepEqual(r.rangeM,[30,120])
  assert.deepEqual(r.scale,[3,12])
  assert.equal(r.hold.intervals,5)
  assert.ok(Math.abs(r.in.excessMsPerSecond-100)<1e-8)
  assert.ok(Math.abs(r.all.excessMsPerSecond-400)<1e-8)
  f[5].projection[5]=0
  assert.throws(()=>lensMotion(f),/lens/)
})
test('normalize over scripted seconds and retain the exact trailing and leading quarter second',()=>{
  for(const n of [8,16,120]){
    const f=poses(n)
    const r=lensMotion(f)
    assert.ok(Math.abs(r.all.excessMsPerSecond-200)<1e-8)
    assert.equal(r.in,null)
    assert.equal(r.out,null)
    assert.equal(r.slowest250.elapsedMs,300)
    f[n].dt=100
    const w=lensMotion(f).slowest250
    assert.equal(w.end,n)
    assert.equal(w.start,n-7.5)
    assert.equal(w.elapsedMs,360)
    f[n].dt=40;f[1].dt=100
    assert.equal(lensMotion(f).slowest250.start,0)
  }
  assert.throws(()=>lensMotion(poses(7)))
  assert.throws(()=>lensMotion(poses(8,0)))
})

function recording(t,{arms='BAAB',control=false,mutate=()=>{}}={}){
  const root=mkdtempSync(join(tmpdir(),'motion-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const save=(dir,name,data)=>writeFileSync(join(dir,name+'.json'),JSON.stringify(data))
  const site='raise',o=programme(site,{select:['space-native-0'],steps:8,warm:4})
  const c=o.schedule[0],file=c.id+'-0'
  const entries=[...arms].map((arm,index)=>({site,index,round:0,arm,key:[site,0,index,arm].join('-')}))
  const runId='fixture',scorerId=scorerIdentity()
  save(root,'manifest',{schema:2,runId,scorerId,opts:[o],entries,rounds:1,arms:[...arms],build:'base',trial:'trial'})
  save(root,'score',{status:'faster',rows:[]})
  for(const {arm,key,index} of entries){
    const dir=join(root,key),started=10000*index
    mkdirSync(dir)
    save(dir,'host',{cpu:'fixture',cpus:2,ram:128,platform:'fixture',browser:'fixture',headed:true,
      started,build:arm==='A'?'base':'trial',buildId:(control||arm==='A'?'a':'b').repeat(64),runId,scorerId,options:o})
    save(dir,'run',{done:true,firstDraw:10,ready:20,completed:1,files:[file],end:started+9000,paths:{},
      launch:{mission:site,time:0,ms:20,output:[1280,720]},device:{threads:2,renderer:'fixture'}})
    const dt=arm==='A'?40:30
    const frames=poses(8,dt).map((f,i)=>({...f,i,turn:i,ms:200+i*dt,cpu:5,time:0,seconds:0,
      seat:0,orbit:0,mapped:true,mapInView:true,projection:f.projection.with(5,1/Math.tan(.36)),
      mode:'track',deck:'flight',band:'ship',requested:2,fov:.72,position:[1,1,1],eye:[0,0,60],
      sun:[1,0,0],view:Array(16).fill(1),render:f.output,jitter:[0,0],phase:i,calls:40,ready:true}))
    mutate(frames,index)
    save(dir,file,{...c,frames,warm:{ready:true,frames:4,ms:100}})
  }
  return motionReport(root)
}
test('read raw timing blocks in adjacent launch order and keep same-build signals diagnostic',t=>{
  const m=recording(t,{control:true}),row=m.sites[0].rows[0]
  assert.deepEqual(m.withheld,[])
  assert.equal(m.historical,false)
  assert.equal(row.status,'control')
  assert.equal(row.signal,'faster')
  assert.deepEqual(row.pairs.map(p=>p.arms.map(a=>a.arm).join('')),['BA','AB'])
  assert.equal(row.pairs[0].arms[0].hold.excessMs,0)
  assert.match(motionMarkdown(m),/control/)
  assert.equal(recording(t,{arms:'ABBA'}).sites[0].rows[0].status,'faster')
})
test('never rank missing arms, unreadiness or mismatched cameras from older summaries',t=>{
  for(const [opts,status] of [[{arms:'A'},'baseline'],
    [{mutate:(f,i)=>{if(i===2)f[1].ready=false}},'review'],
    [{mutate:(f,i)=>{if(i===3)f[1].eye[1]=10}},'invalid']]){
    const m=recording(t,opts)
    assert.equal(m.sites[0].rows.length,0)
    assert.equal(m.withheld[0].status,status)
    assert.match(motionMarkdown(m),/Withheld/)
  }
})
