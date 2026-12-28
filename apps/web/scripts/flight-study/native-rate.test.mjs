import {test} from 'node:test'
import assert from 'node:assert/strict'
import {auditEntry,decision} from './native-rate.mjs'
import {liveEvidence,pilotEvidence} from './wall-live.mjs'
import {courseEvidence,plansDuring} from './native-entry.mjs'

function data(){
  const host={build:'built/trial',site:'forest',cpu:'M',cores:3,ram:7*2**30,platform:'darwin',version:'159',
    viewport:{width:1280,height:720},options:{channel:'chrome'},args:['--use-angle=metal'],warm:45,duration:4000}
  const frame=(ms,t,level)=>({ms,t,mission:'forest',eye:[1,2,3],alpha:Math.PI,beta:Math.PI/2-.2,fov:.8,
    focus:[t*160,0],offset:[t*160,0],altitude:42,ground:10,render:[1280,720],output:[1280,720],
    level,dest:level,range:level*60,lighting:true,whole:true,covered:true,lensReady:true,calls:2,trees:5,
    cam:'track',view:'flight',status:ms<100?'Paused':'Active',running:ms>=100})
  const event=(ms,level,dy,code)=>({ms,stamp:ms-5,level,dest:level,dy,code,trusted:true})
  const l={mode:'native-entry',clock:'wall / native coast / submission',duration:4000,query:'forest&day=7',gpu:'Apple ANGLE Metal',
    launch:{mission:'forest',seed:7,place:[1,2]},site:'forest',start:100,before:frame(70,0,2),done:true,armed:true,plans:[],
    restore:{sent:5,received:10,altitude:42},errors:[],events:[event(100,2,0,'KeyP'),event(800,2,160),event(3000,3,-160)],
    route:{x:0,z:0,yaw:0,pitch:.2,length:640,points:Array.from({length:121},(_,i)=>({east:i*160/30,south:0,altitude:42}))},
    frames:[frame(200,0,2),frame(1200,.1,3),frame(1800,.1,3),frame(3400,.3,2),frame(4140,.3,2)],
    pilot:[{dt:.1,sentMs:125,frame:0,replyMs:230,nextFrame:1,t:.1},{dt:.2,sentMs:1250,frame:2,replyMs:2600,nextFrame:3,t:.3}]}
  l.course=courseEvidence(l)
  l.wall=liveEvidence(l,4000,'forest')
  l.wall.pilot=pilotEvidence(l,4000)
  l.planSummary=plansDuring(l)
  return [host,l]
}
test('physics advances and frame submissions are counted independently',()=>{
  const [h,l]=data()
  const r=auditEntry(h,l,'trial','forest')
  assert.equal(r.summary.advancing,.5)
  assert.equal(r.summary.fps,1)
  assert.equal(r.summary.metres,48)
  assert.equal(r.summary.slowest,2200)
})
test('recorded channel is part of device identity, including default Playwright Chromium',()=>{
  const [h,l]=data()
  const read=()=>auditEntry(h,l,'trial','forest')
  const chrome=read()
  h.options.channel='chromium'
  const chromium=read()
  assert.equal(chromium.device.channel,'chromium')
  assert.equal(decision([chrome,chromium,chromium,chrome]),'unmatched')
  delete h.options.channel
  assert.deepEqual(read().device,chromium.device)
  h.options.channel='other'
  assert.throws(read,/Wrong host/)
})
test('no credit for incomplete runs, changed graphics or dishonest pace',()=>{
  for(const mutate of [l=>l.errors.push('loss'),l=>l.wall.simPerRealSecond++,
    l=>l.course.alongM++,l=>l.frames[2].output[0]=640,l=>l.frames[2].render[1]=360,
    l=>l.frames[1].trees=0,l=>l.frames[2].whole=false,l=>l.events[1].trusted=false,
    l=>l.frames.pop(),l=>l.pilot[0].t=10,l=>l.before.focus[0]++,l=>l.before.running=true]){
    const [h,l]=data()
    mutate(l)
    assert.throws(()=>auditEntry(h,l,'trial','forest'))
  }
})
test('a second order, equivalent views, stable pace and no p95 loss are mandatory',()=>{
  const row=x=>({launchKey:[1],device:'cpu',summary:{fps:x,advancing:x,pace:x,metres:x,p95:10}})
  const rows=[row(1),row(3),row(3),row(1)]
  assert.equal(decision(rows),'faster in both orders')
  for(const mutate of [r=>r.pop(),r=>r[3].failure='bad',r=>r[3].device='other',r=>r[2].launchKey=[2],
    r=>r[1].summary.pending=1,r=>r[1].summary.p95=15,r=>r[2].summary.pace=1,r=>r[2].summary.advancing=2]){
    const altered=structuredClone(rows)
    mutate(altered)
    assert.notEqual(decision(altered),'faster in both orders')
  }
})
