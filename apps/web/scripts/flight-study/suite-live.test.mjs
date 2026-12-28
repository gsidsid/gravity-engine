import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {runInNewContext} from 'node:vm'
import {liveEvidence,pilotEvidence} from './wall-live.mjs'
import {courseEvidence,plansDuring,liveScorerIdentity,liveStamp,finishLive,watchForeground} from './native-entry.mjs'
import {deadlineLag,scoreLive,pairedLive,reportLive} from './suite-live.mjs'

const scorerId=liveScorerIdentity()
const session='10121234-0000-4000-8000-000000000001'
function recording(i,{step=[100,50,50,100][i],entry=false,speed=160,legacy=false}={}){
  const start=1000+i*100,duration=4000,launch={mission:'forest',seed:7,place:[1,2]}
  const host={cpu:'Apple',cores:4,ram:1e10,platform:'darwin',version:'161',site:'forest',
    viewport:{width:1280,height:720},options:{channel:'chromium'},args:['--enable-gpu','--mute-audio','--use-angle=metal'],
    build:'fixture/'+['one','two','two','one'][i],warm:45,...(entry?{duration}:{modes:['live'],seconds:4})}
  const zoom=2+160/2190
  const events=[0,615,2215].map((n,k)=>({ms:start+n,stamp:start+n-3,kind:k?'wheel':'keydown',
    target:k?'space':'',trusted:true,level:k===2?zoom:2,dest:k===2?zoom:2,...(k?{dy:k===1?160:-160}:{code:'KeyP'})}))
  const pilot=[],frames=[]
  function frame(ms,t,level){
    const range=56*(5800/56)**(level-2)
    return {ms,t,dt:step/1000,mission:'forest',view:'flight',cam:'track',status:ms<start?'Paused':'Coasting',
      rate:'1',running:ms>=start,altitude:42,ground:10,focus:[t*speed,0],offset:[t*speed,0],
      alpha:Math.PI,beta:Math.PI/2-.2,eye:[-range,0,0],level,dest:level,range,fov:.82,
      render:[1280,720],output:[1280,720],active:true,whole:true,covered:true,trees:4,lighting:true,lensReady:true,calls:ms}
  }
  for(let j=0;j<duration/step;j++){
    const ms=start+(j+1)*step,t=j*step/1000
    frames.push(frame(ms,t,ms>=events[1].ms&&ms<events[2].ms?zoom:2))
    if(j)pilot.push({frame:j-1,nextFrame:j,dt:step/1000,sentMs:ms-2*step+10,replyMs:ms-step+5,t})
  }
  const raw={start,frames,events,pilot,launch,duration,site:host.site,mode:'live',query:'forest&day=7',ready:45,
    before:frame(start-2,0,2),armed:true,done:true,gpu:'Apple ANGLE Metal',errors:[],
    clock:'wall / native physics and browser inputs / submission'}
  if(!legacy){
    const startedAt=1700000000000+i*10000
    Object.assign(host.options,{session,headed:true})
    raw.provenance={runId:'00000000-0000-4000-8000-00000000000'+i,browser:'chromium',scorerId,session,headed:true,preload:false,
      buildId:'abba'[i].repeat(64),startedAt,endedAt:startedAt+9000}
    Object.assign(host,raw.provenance)
    raw.origin=startedAt+100
    raw.foreground={events:events.map(({kind,stamp,ms})=>({kind,stamp,ms,visible:true,focused:true})),
      end:{ms:start+duration+5,visible:true,focused:true}}
  }
  if(entry){
    Object.assign(raw,{mode:'native-entry',clock:'wall / native coast / submission',plans:[],
      restore:{sent:10,received:20,altitude:42},route:{x:0,z:0,pitch:.2,yaw:0,length:640,
        points:Array.from({length:121},(_,i)=>({east:i*160/30,south:0,altitude:42}))}})
    raw.course=courseEvidence(raw)
    raw.planSummary=plansDuring(raw)
  }
  recalculate(raw)
  return [host,raw]
}
function recalculate(l){
  l.wall=liveEvidence(l,l.duration,l.launch.mission)
  l.wall.pilot=pilotEvidence(l,l.duration)
}
const group=options=>[0,1,2,3].map(i=>scoreLive(...recording(i,options)))

test('reversing an unfinished scroll is valid input but a different sweep',()=>{
  const rows=group(),[h,l]=recording(1)
  const [,out,back]=l.events
  back.level=2.041
  const target=back.level-160/2190
  for(const f of l.frames){
    if(f.ms<out.ms)continue
    if(f.ms<back.ms){
      f.level=back.level
      f.range=56*(5800/56)**(f.level-2)
    }else{
      f.dest=f.level=target
      f.range=(.335*56)*(1/.335)**((target-1.72)/.28)
      const u=(target-1.21)/.79
      f.fov=1.08-.26*u*u*(3-2*u)
    }
    f.eye[0]=-f.range
  }
  recalculate(l)
  rows[1]=scoreLive(h,l)
  assert.equal(rows[1].summary.zoom.returnTarget,target)
  assert.equal(pairedLive(rows).status,'incomplete zoom return')
  l.frames.at(-1).fov=.82
  assert.throws(()=>scoreLive(h,l),/camera/)
})

test('both entry and live recordings recompute the same measured window',()=>{
  for(const entry of [true,false]){
    const rows=group({entry})
    const {summary:s}=rows[0]
    assert.equal(s.submissionsPerSecond,10)
    assert.equal(s.advancingPerSecond,9.75)
    assert.equal(s.movingPerSecond,9.75)
    assert.equal(s.pilot.completed,39)
    assert.equal(s.metres,624)
    assert.equal(s.at30.missed,80)
    assert.equal(s.at60.missed,200)
    assert.equal(s.wheel[0].eventToSubmitMs,88)
    assert.match(pairedLive(rows).status,/faster submissions/)
  }
})

test('a late terminal draw does not earn credit, and its entire gap is retained',()=>{
  const [host,l]=recording(0)
  l.frames.at(-1).ms+=700
  l.foreground.end.ms+=700
  recalculate(l)
  const {summary:s}=scoreLive(host,l)
  assert.equal(s.updates,39)
  assert.equal(s.elapsedMs,4700)
  assert.equal(s.maxMs,800)
  assert.ok(Math.abs(s.at30.worstLagMs-(800-1000/30))<1e-6)
  assert.deepEqual(deadlineLag([{ms:350},{ms:450}],0,400,10),
    {total:4,missed:3,longest:3,p95LagMs:250,worstLagMs:250})
})

test('timing forgeries, missing scene, paused flight, hidden control and software fail',()=>{
  for(const alter of [
    (h,l)=>l.wall.updates++, (h,l)=>l.errors.push('lost context'), (h,l)=>l.frames.pop(),
    (h,l)=>l.events[1].target='dialog', (h,l)=>l.events[2].trusted=false, (h,l)=>l.pilot[0].replyMs=1,
    (h,l)=>l.frames[1].running=false, (h,l)=>l.frames[2].active=false, (h,l)=>l.frames[1].render[0]=960,
    (h,l)=>l.frames.at(-1).lensReady=false, (h,l)=>l.frames[3].rate='2', (h,l)=>l.gpu='Apple Metal SwiftShader',
    (h,l)=>l.frames[8].fov=.72, (h,l)=>l.frames[8].range+=2,
    h=>h.options.probe='stock',h=>h.options.software=true,h=>h.options.channel='other'
  ]){
    const pair=recording(1)
    alter(...pair)
    assert.throws(()=>scoreLive(...pair))
  }
})

test('stationary ticks, camera drift, repeat noise and paired regressions cannot win',()=>{
  assert.equal(pairedLive(group({speed:0})).status,'near-stationary')
  for(const mutate of [
    r=>r[1].device.channel='chrome',r=>r[2].launchKey.initial[1]+=2,r=>r[2].buildId='f'.repeat(64),
    r=>r[1].identity=r[2].identity,r=>r[1].states[1].xyz[0]+=2,
    r=>r[1].summary.advancingPerSecond=11,r=>r[1].summary.p95Ms=101,r=>r[1].summary.at30.missed=81,
    r=>r[2].summary.pace-=.2,r=>r[1].summary.metres-=12,r=>r[2].failure='missing'
  ]){
    const rows=group()
    mutate(rows)
    assert.doesNotMatch(pairedLive(rows).status,/faster/)
  }
})

test('live stamps hash the fixture before measurement and bind the same session to its log',async()=>{
  const tmp=mkdtempSync(join(tmpdir(),'flight-build-'))
  try{
    writeFileSync(join(tmp,'game.js'),'original')
    assert.equal(await liveStamp(tmp,'chrome'),null)
    writeFileSync(join(tmp,'sandbox.html'),'fixture')
    await assert.rejects(liveStamp(tmp,'chrome',{session:'label'}),/UUID/)
    const tagged=await liveStamp(tmp,'chrome',{session,headed:true})
    assert.equal(tagged.session,session)
    assert.equal(tagged.headed,true)
    const host=await liveStamp(tmp,'chrome'),log={}
    finishLive(host,log)
    assert.deepEqual(log.provenance,host)
    assert.equal(host.browser,'chrome')
    assert.ok(host.startedAt<=host.endedAt)
    assert.match(host.scorerId,/^[a-f0-9]{64}$/)
    writeFileSync(join(tmp,'game.js.map'),'debug')
    const copy=await liveStamp(tmp,'chrome')
    assert.notEqual(host.runId,copy.runId)
    assert.equal(host.buildId,copy.buildId)
    writeFileSync(join(tmp,'game.js'),'changed')
    assert.notEqual(host.buildId,(await liveStamp(tmp,'chrome')).buildId)
  }finally{rmSync(tmp,{recursive:true,force:true})}
})

test('host and log stamps must match and span the entire measured period',()=>{
  for(const key of ['runId','browser','startedAt','endedAt','buildId','scorerId','session','headed','preload']){
    const [host,raw]=recording(1)
    delete raw.provenance[key]
    assert.throws(()=>scoreLive(host,raw),/provenance/)
  }
  const [host,raw]=recording(0)
  raw.provenance.endedAt=host.endedAt=host.startedAt+3999
  assert.throws(()=>scoreLive(host,raw),/interval/)
})

test('browser evidence keeps an intervening focus loss even after returning to the flight',async()=>{
  const events={},live={armed:true}
  const listen=(type,f)=>{events[type]=f}
  const context={window:{__live:live},performance:{now:()=>10},addEventListener:listen,
    document:{addEventListener:listen,hasFocus:()=>true,visibilityState:'visible'}}
  const execute=fn=>runInNewContext('('+fn.toString()+')()',context)
  const done=await watchForeground({addInitScript:execute,evaluate:execute})
  const fire=type=>events[type]({type,timeStamp:9,isTrusted:true,code:'KeyP'})
  fire('blur')
  assert.equal(live.foreground,undefined)
  for(const kind of ['keydown','wheel','blur','focus','visibilitychange','wheel'])fire(kind)
  live.done=true
  fire('pagehide')
  await done()
  assert.equal(live.foreground.events.map(r=>r.kind).join(),'keydown,wheel,blur,focus,visibilitychange,wheel')
  assert.equal(live.foreground.end.focused,true)
})

test('unverified foreground and sessions preserve individual metrics but cannot qualify',()=>{
  for(const alter of [
    (h,l)=>{delete l.foreground}, (h,l)=>l.foreground.events[1].visible=false,
    (h,l)=>l.foreground.events[0].focused=false, (h,l)=>l.foreground.events[2].stamp++,
    (h,l)=>l.foreground.events.push({kind:'blur'}), (h,l)=>l.foreground.end.ms-=10,
    (h,l)=>l.foreground.end.focused=false, (h,l)=>l.origin+=9000,
    (h,l)=>{h.options.headed=h.headed=l.provenance.headed=false},
    (h,l)=>{delete h.options.session;h.session=l.provenance.session=null},
    (h,l)=>{for(const k of ['headed','preload','session']){delete h.options[k];delete h[k];delete l.provenance[k]}}
  ]){
    const rows=[0,1,2,3].map(i=>{
      const args=recording(i)
      alter(...args)
      return scoreLive(...args)
    })
    const result=pairedLive(rows)
    assert.equal(result.status,'archive only')
    assert.equal(result.provenance,undefined)
    assert.equal(rows[2].summary.updates,80)
  }
  const rows=group()
  assert.equal(pairedLive(rows).session,session)
  rows[1].session='10121234-0000-4000-8000-000000000002'
  assert.equal(pairedLive(rows).status,'unmatched recording session')
  const [h,l]=recording(0)
  delete h.options.headed
  assert.throws(()=>scoreLive(h,l),/provenance/)
  h.preload=l.provenance.preload=true
  assert.equal(scoreLive(h,l).foreground,true)
})

test('same-build controls must also complete the flight and zoom',()=>{
  for(const [alter,status] of [
    [r=>r.summary.zoom.complete=false,'incomplete zoom return'],
    [r=>r.states[1].xyz[0]+=2,'trajectory mismatch'],
    [r=>r.summary.metres=5,'near-stationary']
  ]){
    const rows=group()
    rows[1].buildId=rows[2].buildId=rows[0].buildId
    alter(rows[1])
    assert.equal(pairedLive(rows).status,status)
  }
})

test('content, scorer, distinct run IDs and launch chronology govern the comparison',()=>{
  const rows=group()
  rows[0].build='copy'
  rows[1].build=rows[2].build=rows[3].build
  assert.match(pairedLive(rows).status,/faster/)
  assert.match(pairedLive(rows.toReversed()).status,/out-of-order/)
  rows[1].buildId=rows[2].buildId=rows[0].buildId
  assert.equal(pairedLive(rows).status,'same build control')
  rows[0].endedAt=rows[1].startedAt+1
  assert.match(pairedLive(rows).status,/overlapping/)
  rows[0].runId=rows[1].runId
  assert.match(pairedLive(rows).status,/duplicate run/)
  const old=group({legacy:true})
  assert.equal(pairedLive(old).status,'archive only')
  assert.equal(old[1].summary.submissionsPerSecond,20)
  const stale=group()
  stale[2].scorerId='0'.repeat(64)
  assert.equal(pairedLive(stale).status,'archive only')
})

test('folder labels cannot establish build provenance or replace a failed repeat',()=>{
  const tmp=mkdtempSync(join(tmpdir(),'flight-abba-'))
  try{
    const dirs=['trial','old','x','y'].map((name,i)=>{
      const dir=join(tmp,name),[host,raw]=recording(i)
      mkdirSync(dir)
      writeFileSync(join(dir,'host.json'),JSON.stringify(host))
      writeFileSync(join(dir,'live.json'),JSON.stringify(raw))
      return dir
    })
    assert.match(reportLive(dirs).result.status,/faster/)
    assert.equal(reportLive(dirs.toReversed().map((d,i)=>i===2?dirs[2]:d)).result.status,'duplicate capture')
    writeFileSync(join(dirs[3],'live.json'),JSON.stringify({mode:'live',errors:['WebGL context lost']}))
    const report=reportLive(dirs)
    assert.equal(report.result.status,'incomplete')
    assert.match(report.rows[3].failure,/context lost/)
  }finally{rmSync(tmp,{recursive:true,force:true})}
})
