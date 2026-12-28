import test from 'node:test'
import assert from 'node:assert/strict'
import {navigation} from '../../src/sandbox/view/navigation.ts'
import {response,usable,cameraSamples,cameraSummary} from './native-camera.mjs'

const host={width:1280,height:720,platform:'darwin'}
function frame(level=2,dest=level,alpha=.8){
  const range=61*Math.pow(5800/61,level-2)
  const c=Math.cos(alpha),s=Math.sin(alpha)
  return {ms:90,t:0,mission:'dune',deck:'flight',mode:'track',status:'Paused',focus:[0,0],running:false,
    level,dest,alpha,range,fov:.75,eye:[c*range,0,s*range],view:[0,0,c,0,0,1,0,0,0,0,s,0,0,0,-range,1],
    calls:1,active:true,whole:true,covered:true,lensReady:true,focused:true,lighting:true,
    render:[1280,720],output:[1280,720]}
}
test('the view, eye and input must all move, with reversals in the requested direction',()=>{
  const a=frame(),wheel={kind:'wheel',dy:-100},drag={kind:'pointermove'}
  assert.equal(response(wheel,a,frame(2.001,1.9)),false)
  assert.equal(response(wheel,a,{...frame(1.99,1.9),view:a.view}),false)
  assert.equal(response(wheel,a,{...frame(1.99,1.9),eye:a.eye}),false)
  assert.equal(response(wheel,a,frame(1.99,1.9)),true)
  const b=frame(2,2,.9)
  assert.equal(response(drag,a,{...frame(2.05),alpha:.9}),false)
  assert.equal(response(drag,a,{...b,view:frame(2,2,.7).view}),false)
  assert.equal(response(drag,a,b),true)
})

test('an incomplete surface, city preview or downsample cannot satisfy readiness',()=>{
  const a=frame()
  assert.equal(usable(a,'dune'),true)
  for(const k of ['whole','calls','active','covered','focused','lensReady','lighting'])
    assert.equal(usable({...a,[k]:false},'forest'),false)
  assert.equal(usable({...a,render:[896,504]},'dune'),false)
  assert.equal(usable({...a,port:true,share:.9},'spaceport'),false)
  assert.equal(usable({...a,port:true,share:1},'spaceport'),true)
})

test('separate dispatch and first response from confirmed readiness and unique full presentation',()=>{
  const events=[{kind:'wheel',dy:-100,stamp:94,ms:99,index:1,level:2,dest:2}]
  const frames=[frame(),frame(1.99,1.97),frame(1.98,1.97),frame(1.97),frame(1.97),frame(1.97)]
    .map((f,i)=>({...f,ms:90+i*10,lensReady:i!==1}))
  const display={samples:frames.map((f,i)=>({i,presented:f.ms+20,eventUs:i===2?1:i,
    missing:i===3,status:i===4?'STATE_PRESENTED_PARTIAL':'STATE_PRESENTED_ALL'}))}
  const [r]=cameraSamples({site:'dune',events,frames},display)
  assert.equal(r.queueMs,5)
  assert.equal(r.submitted.change.fromDispatchMs,1)
  assert.equal(r.submitted.change.fromStampMs,6)
  assert.equal(r.submitted.usable.i,3)
  assert.equal(r.submitted.rested.i,4)
  assert.equal(r.presented.change.i,5)
  assert.equal(r.presented.rested.fromStampMs,66)
  events.push({...events[0],index:2,dy:100,ms:101})
  assert.equal(cameraSamples({events,frames})[0].submitted.usable,null)
})

// Use the shipping spring and actual wheel impulses. The first frame after
// each send has the previous tick, as it does with the native pilot worker.
function live(){
  const route=navigation(),frames=[],events=[],pilot=[]
  let ms=100,t=0
  const enter=(kind,extra)=>events.push({kind,ms,stamp:ms-1,index:frames.length,
    target:'space',trusted:true,level:route.level,dest:route.destination,...extra})
  const next=(alpha=.8)=>{
    const i=frames.length
    // ms is the previous submission. Its request was posted before that
    // draw. The reply must arrive after it and before the next post (+5).
    if(i)pilot.push({dt:.05,sentMs:ms-45,replyMs:ms+2,frame:i-1,nextFrame:i,t})
    route.step(.05)
    ms+=50
    frames.push({...frame(route.level,route.destination,alpha),ms,t,focus:[t*90,0],running:true,status:'Playing'})
    t+=.05
  }
  enter('keydown',{code:'KeyP'})
  next();next()
  for(const dy of [-91,169,-167,159,-141]){
    enter('wheel',{dy,unit:0})
    route.scroll(dy)
    next()
    if(![-167,159].includes(dy)){
      for(let i=0;route.level!==route.destination&&i<100;i++)next()
      next()
    }
  }
  const pos={x:25,y:20,id:1,buttons:1}
  enter('pointerdown',pos)
  enter('pointermove',{...pos,x:48})
  enter('pointerup',{...pos,x:48,buttons:0})
  next(.85);next(.86)
  return {frames,events,pilot,site:'dune',gpu:'ANGLE Metal',start:100,duration:ms-100,
    before:frame(),errors:[],done:true}
}

test('two spring stops, in-flight reversals, genuine drag and live pilot clock',()=>{
  const log=live()
  const result=cameraSummary(log,host)
  assert.deepEqual(log.errors,[])
  assert.ok(result.samples[0].submitted.rested.level<2)
  assert.ok(result.samples[1].submitted.rested.level>2)
  assert.equal(result.samples[3].previousStillMoving,true)
  assert.equal(result.reversalsInMotion,2)
  assert.equal(result.samples[5].submitted.usable.after,2)
  assert.ok(Math.abs(result.meanNetGroundSpeed-90)<1e-6)
})

test('untrusted, obstructed, frozen or inactive play can never earn a valid run',()=>{
  for(const corrupt of [
    l=>{l.events[1].trusted=false},l=>{l.events[2].target='dialog'},l=>{l.frames.at(-1).running=false},
    l=>{l.frames.forEach(f=>f.t=0)},l=>{l.frames.forEach(f=>f.view=l.before.view)},
    l=>{l.events.find(e=>e.kind==='pointerup').id=2},l=>{l.frames[2].impact=true},
    l=>{l.gpu='SwiftShader'},l=>{l.pilot=[]},l=>{l.frames.forEach(f=>f.lensReady=false)}
  ]){
    const log=live()
    corrupt(log)
    cameraSummary(log,host)
    assert.ok(log.errors.length)
  }
})

test('a pilot reply dated before the submission that posted it is invalid',()=>{
  const log=live()
  log.pilot[0].replyMs=log.frames[0].ms-5
  cameraSummary(log,host)
  assert.ok(log.errors.includes('Missing, stale or mistimed pilot tick'))
})
