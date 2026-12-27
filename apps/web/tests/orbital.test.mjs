// Node 24. These tests use the same worker and attitude WASM as the browser.
// The command sink is captured only to assert that no forecast mutates flight.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {after,test} from 'node:test'
import {initSync} from '../src/pkg/gravity.js'
import {preset,RADIUS,saveFrame} from '../src/sandbox/simulation/schema.ts'
import {add,cross,direction,dot,mag,mu,scale,triad,zero} from '../src/sandbox/simulation/frames.ts'
import {advanceProgram,loadProgram,nextPulse} from '../src/sandbox/simulation/guidance.ts'
import {ahead,delayByAngle,landmarks,latest,plane,planeTurn,retime,sameLap,secondsTo,tilt} from '../src/sandbox/orbital/elements.ts'
import {changeComponent,pull} from '../src/sandbox/orbital/controls.ts'
import {place,spread} from '../src/sandbox/orbital/layout.ts'
import {occulted,pick,projectArc} from '../src/sandbox/orbital/project.ts'

initSync({module:readFileSync(new URL('../src/pkg/gravity_bg.wasm',import.meta.url))})
let response
const prior=globalThis.self
const worker=globalThis.self={postMessage:r=>response=structuredClone(r)}
after(()=>{if(prior)globalThis.self=prior;else delete globalThis.self})
await import('../src/sandbox/simulation/flight.worker.ts')
const send=async request=>{
 response=undefined
 await worker.onmessage({data:structuredClone(request)})
 assert.ok(response)
 assert.notEqual(response.kind,'error',response.message)
 return response.tick??response
}
const start=mission=>send({kind:'reset',setup:preset(mission)})
const preview=(dv,delay=180,snapshot)=>send({kind:'plan',snapshot,revision:7,spec:{scope:'orbit',dv,delay,throttle:1}})
const close=(a,b,tolerance=1e-6)=>assert.ok(Math.abs(a-b)<=tolerance,`${a} ≠ ${b} by more than ${tolerance}`)
const tau=2*Math.PI

test('signed plane tilt and ascending nodes distinguish opposite polarities from an equatorial start',async()=>{
 const t=await start('raise')
 const unchanged=saveFrame(t)
 const results=[]
 for(const sign of [1,-1]){
   const {craft,maneuver:m,revision}=await preview([0,0,100*sign])
   assert.equal(revision,7)
   assert.equal(m.enough,true)
   assert.ok(m.duration>0)
   const final=plane(craft.state)
   close(final.inclination,1.9504,.0001)
   close(tilt(t.craft.state,craft.state,m.point),sign*final.inclination)
   const marks=landmarks(craft)
   const asc=marks.find(l=>l.code==='AN'),desc=marks.find(l=>l.code==='DN')
   assert.ok(asc&&desc&&dot(asc.point,desc.point)<0)
   close(asc.point[2],0)
   close(desc.point[2],0)
   assert.ok(cross(final.normal,asc.point)[2]>0&&cross(final.normal,desc.point)[2]<0)
   results.push(final.longitude)
 }
 close(Math.abs(results[1]-results[0]),180,.0001)
 const check=await send({kind:'pilot',dt:0,axes:zero,throttle:0,assist:true,samples:false})
 assert.deepEqual(saveFrame(check),unchanged)
})

test('alignment predicts an early miss, and the live interlock refuses to fire if called anyway',async()=>{
 for(const [delay,expected] of [[1,'missed'],[8,'done']]){
   let t=await start('raise')
   const first=saveFrame(t)
   const {maneuver:m}=await preview([0,0,100],delay)
   const repeated=await preview([0,0,100],delay,t)
   assert.deepEqual(repeated.maneuver,m)
   assert.ok(m.slew_s>2&&m.slew_s<4)
   assert.equal(m.slew_s>delay,expected==='missed')
   // Deliberately bypass the editor to preserve live missed-window coverage.
   let program=loadProgram(m,true,t),result,fire
   for(let i=0;i<800;i++){
     const p=nextPulse(t,{program,rate:1,manual:false,steering:false,assist:true,throttle:0},.05,zero)
     if(p.missed){result='missed';break}
     if(p.ignition)fire=t.craft.state.time_s
     const next=await send(p.request)
     program=advanceProgram(program,t,next);t=next
     if(!program){result='done';break}
   }
   assert.equal(result,expected)
   if(result==='missed'){
     assert.equal(fire,undefined)
     assert.equal(t.craft.state.fuel_kg,first.craft.fuel_kg)
   }else{
     close(fire,delay)
     assert.ok(t.craft.state.fuel_kg<first.craft.fuel_kg)
   }
   await send({kind:'restore',save:first})
   assert.deepEqual((await preview([0,0,100],delay)).maneuver,m)
 }
})

test('turn allowance covers mixed burns, coarse and irregular frames and damaged RCS',async()=>{
 const cadences=[[.016],[.05],[.125],[.2],[.019,.091,.152,.039,.2]]
 const vectors=[[10,-2,6],[-10,0,0],[0,0,-10],[0,10,0],[-10,-10,10]]
 for(const [j,authority] of [1,.5,.2,.1].entries()){
   for(const [k,frames] of cadences.entries()){
     const dv=vectors[(j+k)%vectors.length]
     const id=JSON.stringify({authority,dv,frames})
     const save=saveFrame(await start('raise'))
     save.hardware.rcs_fraction=save.hardware.cabin.integrity=authority
     if(authority<1)save.pose.omega_rad_s=[.21,-.13,.09]
     let t=await send({kind:'restore',save})
     close(t.hardware.rcs_fraction,authority)
     // Reforecast near the turn limit because delaying ignition also
     // rotates the basis in which the requested vector is expressed.
     let delay=4,m
     for(let i=0;i<3;i++){
       m=(await preview(dv,delay)).maneuver
       assert.notEqual(m.slew_s,null,id)
       delay=m.slew_s+.02
     }
     m=(await preview(dv,delay)).maneuver
     assert.ok(m.slew_s!==null&&m.slew_s<=delay,id)
     let program=loadProgram(m,true,t),fired
     for(let i=0;i<1600&&program;i++){
       const p=nextPulse(t,{program,rate:1,manual:false,steering:false,assist:true,throttle:0},frames[i%frames.length],zero)
       assert.equal(p.missed,false,id)
       if(p.ignition)fired=t.craft.state.time_s
       const next=await send(p.request)
       program=advanceProgram(program,t,next)
       t=next
     }
     assert.ok(!program,id)
     close(fired,delay)
   }
 }
})

test('no RCS authority cannot estimate a new attitude as already aligned',async()=>{
 const t=await start('raise')
 t.pose.rcs_kg=0
 const normal=await preview([0,0,100],90,t)
 assert.equal(normal.maneuver.slew_s,null)
 const forward=await preview([10,0,0],1,t)
 assert.equal(forward.maneuver.slew_s,0)
})

test('a requested turn keeps impulsive speed and radial velocity on an eccentric orbit',async()=>{
 const t=await start('escape')
 const f=t.craft
 const lead=delayByAngle(f,113)
 assert.ok(Math.abs(lead-f.period_s*113/360)>60)
 const {maneuver:m}=await preview(zero,lead)
 close(ahead(f,m.point),113,.0001)
 const {position_m:r,velocity_m_s:v}=m.point
 const frame=triad(m.point)
 assert.ok(Math.abs(dot(r,v))/mag(r)>100)
 for(const d of [1,-4.8,13,-17]){
   const dv=planeTurn(m.point,d)
   const aimed=add(v,scale(direction(m.point,dv),mag(dv)))
   close(mag(aimed),mag(v),1e-7)
   close(dot(r,aimed)/mag(r),dot(r,v)/mag(r))
   close(tilt(m.point,{...m.point,velocity_m_s:aimed},m.point),d)
   assert.equal(Math.sign(dot(aimed,frame.normal)),Math.sign(d))
 }
})

test('unambiguous apsides and no fictitious nodes on circular or radial paths',async()=>{
 const {craft:c}=await start('station')
 assert.equal(plane(c.state).ascending,undefined)
 assert.deepEqual(landmarks(c),[])
 const radial={...c.state,velocity_m_s:[50,0,0]}
 assert.equal(plane(radial),undefined)
 assert.equal(planeTurn(radial,5),undefined)
 const {craft:f}=await start('raise')
 const marks=landmarks(f)
 assert.equal(marks.length,2)
 for(const l of marks){
   close(mag(l.point)-RADIUS,l.code==='Pe'?f.periapsis_m:f.apoapsis_m)
   close(l.delay,l.code==='Pe'?f.period_s:.5*f.period_s,.001)
 }
 const {craft:fall}=await start('rescue')
 assert.ok(fall.periapsis_m<0)
 assert.ok(!landmarks(fall).some(l=>l.code==='Pe'))
})

test('open hyperbolic and parabolic arcs use nonperiodic flight times',()=>{
 const r=RADIUS+400e3
 for(const e of [1,1.02,1.6]){
   const f={period_s:null,state:{position_m:[r,0,0],velocity_m_s:[0,Math.sqrt(mu*(1+e)/r),0]}}
   const p=r*(1+e)
   close(secondsTo(f,f.state.position_m),0)
   const dt=secondsTo(f,[0,p,0])
   assert.ok(dt>0&&dt<43200)
   assert.equal(secondsTo(f,[0,-p,0]),undefined)
   if(e===1)close(dt,(2/3)*Math.sqrt(p**3/mu))
   else {
     const a=r/(e-1)
     const H=Math.acosh((p/a+1)/e)
     close(dt,Math.sqrt(a**3/mu)*(e*Math.sinh(H)-H),1e-6)
   }
 }
})

test('numeric and gesture edits preserve other axes, epoch and mid-pull fine control',()=>{
 const n={dv:[12,34,56],delay:90,at:125,throttle:.65,scope:'orbit'}
 assert.deepEqual(changeComponent(n,2,-150.125),{...n,dv:[12,34,-150.125]})
 assert.equal(changeComponent(n,2,NaN),n)
 assert.equal(changeComponent(n,3,55),n)
 assert.equal(changeComponent(n,1,5000).dv[1],3000)
 assert.equal(retime(n,10,latest+55).at,10+latest)
 assert.equal(retime(n,10,NaN),n)
 assert.equal(sameLap(5399,2,5400),0)
 assert.equal(sameLap(1,5399,5400),5401)
 const input=pull(20,5000),a=input(40,1)
 close(input(40,.1),a)
 assert.ok(input(41,.1)-a<.4)
 close(input(40,.1),a)
 close(input(0,1),20)
})

test('occulted coast points are clipped from both rendering and timing hits',async()=>{
 const f=(await start('station')).craft
 const eye=[4*RADIUS,0,0]
 // Match Babylon.Vector3, whose components are prototype getters.
 class Projected {
   constructor([x,y,z]){this._x=100*y/(eye[0]-x);this._y=100*z/(eye[0]-x)}
   get x(){return this._x}
   get y(){return this._y}
   get z(){return .5}
 }
 const project=p=>new Projected(p)
 assert.equal(occulted(eye,f.state.position_m),false)
 assert.equal(occulted(eye,scale(f.state.position_m,-1)),true)
 const arcs=projectArc(f.path_m,project,eye)
 assert.ok(arcs.length===2&&arcs.every(line=>line.length>3))
 for(const run of arcs)for(const {world} of run)assert.ok(!occulted(eye,world))
 const hit=pick(arcs,f,0,0)
 close(hit.delay,0)
 assert.equal(pick(arcs,f,0,40),undefined)
 const point=f.path_m[17],{x,y}=project(point)
 close(pick(arcs,f,x,y).delay,f.period_s*17/(f.path_m.length-1))
 const pole=[0,0,5*RADIUS]
 const top=projectArc(f.path_m,([x,y])=>({x,y,z:.4}),pole)
 assert.equal(top.length,1)
 assert.equal(top[0].length,f.path_m.length)
})

test('all six grip centres stay separated through collinearity and near-zero projected axes',()=>{
 let previous
 for(const radius of [44,56,66,76,89]){
   for(let i=0;i<=360;i++){
     const yaw=tau*i/360
     const b=.1*Math.sin(yaw*2)
     const axes=spread([{x:Math.sin(yaw),y:b},{x:Math.cos(yaw),y:b},{x:0,y:i===180?0:1}],radius,previous)
     previous=axes
     for(let j=0;j<3;j++){
       for(let k=j+1;k<3;k++){
         const nearest=radius*Math.sqrt(2-2*Math.abs(Math.cos(axes[j]-axes[k])))
         assert.ok(nearest>=44-1e-6,`Collision at ${i}°, ${radius}px, ${nearest}`)
       }
     }
   }
 }
})

test('the complete grip clears the instrument panels and every edge on narrow screens',()=>{
 for(const [w,h] of [[1440,900],[393,852],[320,568]]){
   const panels=w>=1280?[{left:30,top:180,right:340,bottom:710}]:[{left:12,top:h*.6,right:w-12,bottom:h-12}]
   for(const x of [-200,0,16,w/2,w+150])for(const y of [-40,100,h/2,h]){
     const p=place({x,y},w,h,panels)
     assert.ok(p)
     const span=p.radius+24
     assert.ok(p.x>=span&&p.y>=span&&p.x<=w-span&&p.y<=h-span)
     for(const r of panels)assert.ok(p.x+span<=r.left||p.x-span>=r.right||p.y+span<=r.top||p.y-span>=r.bottom)
   }
 }
})
