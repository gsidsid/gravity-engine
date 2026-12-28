import test from 'node:test'
import assert from 'node:assert/strict'
import {auditEntry} from './native-rate.mjs'
import {liveEvidence,pilotEvidence} from './wall-live.mjs'
import {courseEvidence,plansDuring} from './native-entry.mjs'
import {match,trajectory} from './city-drift.mjs'
import {predictedPath} from './city-drift-worker.mjs'

function trial({step=.125,bend=3,zoom=1550}={}){
  const host={build:'built/prior',site:'city',cpu:'Apple M1',cores:3,ram:7*2**30,platform:'darwin',version:'159',
    viewport:{width:1280,height:720},options:{channel:'chrome'},args:['--use-angle=metal'],warm:45,duration:4000}
  const event=(ms,level,dy,code)=>({ms,stamp:ms-1,level,dest:level,dy,code,trusted:true})
  function frame(ms,t){
    const level=ms>=zoom&&ms<3000?2.073:2
    const range=level===2?61:84
    const fov=.75,projection=Array(16).fill(0)
    projection[5]=1/Math.tan(fov/2)
    return {ms,t,mission:'spaceport',level,dest:level,range,eye:[range,0,0],sight:Array(16).fill(0),projection,
      alpha:Math.PI,beta:Math.PI/2-.62,fov,focus:[160*t,bend*t*t],offset:[160*t,bend*t*t],velocity:[160,0,2*bend*t],
      altitude:75,ground:24,render:[1280,720],output:[1280,720],rate:'1',cam:'track',view:'flight',status:ms<100?'Paused':'Coasting',
      running:ms>=100,lighting:true,whole:true,covered:true,lensReady:true,active:true,port:true,portShare:1,cityExample:1,calls:8}
  }
  const source={mode:'native-entry',clock:'wall / native coast / submission',duration:4000,query:'spaceport',
    gpu:'Apple ANGLE Metal',launch:{mission:'spaceport',seed:7,place:[1,2]},site:'city',start:100,before:frame(70,0),done:true,
    armed:true,plans:[],restore:{sent:5,received:10,altitude:75},errors:[],
    events:[event(100,2,0,'KeyP'),event(zoom,2,160),event(3000,2.073,-160)],
    route:{x:0,z:0,yaw:0,pitch:.62,length:640,margin:35,evidence:{addresses:8,ward:[5,200]},
      points:Array.from({length:121},(_,i)=>({east:i*160/30,south:0,altitude:75,ground:24}))},
    frames:Array.from({length:18},(_,i)=>frame(162+240*i,i*step)),
    pilot:Array.from({length:17},(_,i)=>({dt:step,sentMs:140+i*240,frame:i,replyMs:262+i*240,nextFrame:i+1,t:(i+1)*step}))}
  source.course=courseEvidence(source)
  source.wall=liveEvidence(source,4000,'spaceport')
  source.wall.pilot=pilotEvidence(source,4000)
  source.planSummary=plansDuring(source)
  return [host,source,'prior']
}

test('a faster clock reaches the same bend and still fails the original course',()=>{
  const a=trial({step:.1}),b=trial()
  assert.ok(auditEntry(...a,'city').summary)
  assert.throws(()=>auditEntry(...b,'city'),/off-course/)
  const raw=structuredClone(b)
  const result=match(trajectory(...a),trajectory(...b))
  assert.equal(result.until,1.6)
  assert.ok(result.matchedTravel)
  assert.ok(result.peak.positionM<.02)
  assert.ok(result.failures.includes('Original lateral gate failed'))
  assert.ok(result.peak.eyeM>1)
  assert.ok(result.samples.every(row=>row.t<=result.until))
  assert.deepEqual(b,raw)
})

test('the independent curved tube checks the entire course, including along-track and vertical errors',()=>{
  const arc=t=>({t,along:160*t,across:3*t*t,altitude:75,clearance:51,impact:false})
  const reference=Array.from({length:121},(_,i)=>arc(i/30))
  const args=trial()
  const {actual}=trajectory(...args)
  const result=predictedPath(reference,actual)
  assert.ok(result.inside&&result.maxM<.001)
  assert.throws(()=>auditEntry(...args,'city'),/off-course/)
  for(const changed of [{across:23},{altitude:86},{along:331},{impact:true},{clearance:0}]){
    const bad=structuredClone(actual)
    Object.assign(bad.at(-1),changed)
    assert.equal(predictedPath(reference,bad).inside,false)
  }
  assert.throws(()=>predictedPath(reference.slice(1),actual),/Invalid reference/)
  assert.throws(()=>predictedPath(reference,[...actual,arc(4.1)]),/Outside/)
})

test('catch a changed physical path, a short sample and a different launch',()=>{
  const a=trajectory(...trial())
  assert.equal(match(a,trajectory(...trial({bend:3.4}))).matchedTravel,false)
  assert.equal(match(a,trajectory(...trial({step:.09}))).matchedTravel,false)
  const b=structuredClone(a)
  b.launch.launch.seed++
  assert.throws(()=>match(a,b),/Different launch/)
})

test('reject incomplete or dishonest logs, including missing city or collision after the first bad frame',()=>{
  for(const edit of [
    s=>s.done=false,s=>s.errors.push('WebGL context lost'),s=>s.wall.updates++,
    s=>s.planSummary.knots++,s=>s.events[1].trusted=false,s=>s.pilot[1].t=.9,
    s=>s.frames[16].impact=true,s=>s.frames[16].cityExample=0,s=>s.frames[16].covered=false,
    s=>s.frames[16].alpha+=.1,s=>s.frames[16].offset[1]++,s=>s.frames[16].lensReady=false,
    s=>s.frames[16].render[0]=1,s=>s.frames[16].velocity[0]=NaN,s=>s.frames[16].range=1,
    s=>s.frames[15].across=0,s=>s.errors=[],
  ]){
    const args=trial()
    edit(args[1])
    assert.throws(()=>trajectory(...args))
  }
})
