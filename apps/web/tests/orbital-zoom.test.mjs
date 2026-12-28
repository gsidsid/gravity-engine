// Run the real lens controller with the same local pose and physical globe
// radius as a pilot. No RAF, clock, shader warm-up or frame skipping.
import assert from 'node:assert/strict'
import test from 'node:test'
import {registerHooks} from 'node:module'
import {Vector3 as V, Quaternion as Q} from '@babylonjs/core/Maths/math.vector.js'
import {createHandover,reachOf} from '../src/sandbox/view/handover.ts'
import {navigation,lenses,smooth} from '../src/sandbox/view/navigation.ts'
import {local} from '../src/sandbox/simulation/frames.ts'
import {globe,goTo} from '../src/sandbox/simulation/body.ts'
const hooks=registerHooks({
  resolve(name,context,next){
    if(context.parentURL?.includes('/src/sandbox/')){
      if(name.startsWith('@babylonjs/core/')&&!name.endsWith('.js'))name+='.js'
      if(/^\.\.?\//.test(name)&&!/[.](ts|js|json)$/.test(name))name+='.ts'
    }
    return next(name,context)
  }
})
const {dolly,mapLens,daylitLens}=await import('../src/sandbox/view/dolly.ts')
hooks.deregister()
goTo({globe:true})
const home=globe.radius_m
const island={alpha:278*Math.PI/180+Math.PI/2,beta:1.34,radius:52,fov:.75,roll:0}
const pose=Q.Identity(),zero=V.Zero()
const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,V.Dot(a,b)/(a.length()*b.length()))))*180/Math.PI
const horizon=local([home+133,0,0])
function picture(level,globe,track=island,altitude=133,ground=()=>-133,aspect=16/9){
  return dolly(level,track,globe,horizon,pose,altitude,133,zero,aspect,false,ground)
}
function travel(hz,az){
  const route=navigation(),step=createHandover(),dt=1/hz
  const target=daylitLens(horizon,new V(Math.sin(az),Math.cos(az),-.25).normalize())
  let aperture,previous
  step({height:133,range:52,standing:true,mapped:true,seconds:dt,preparing:true})
  const stats={turn:0,step:0,centre:0,rise:0,fall:0,duration:0}
  for(const destination of [4,2]){
    route.go(destination)
    // The globe's target has to be known before it starts moving.
    if(route.wantsMap&&!aperture)aperture=target
    assert(aperture)
    for(let i=1;i<=5*hz;i++){
      const {level}=route.step(dt)
      const {view,range,height}=picture(level,aperture)
      const hand=step({height:133,range,standing:true,mapped:true,seconds:dt})
      const [start,end]=hand.reach??reachOf(hand.share)
      assert(end>start)
      // Centre ray through the ship, using the depth ramp from cloudsOverShader.
      // The moving hull itself is excluded from this ramp in the game.
      const centre=hand.ground?smooth(3.8,4.7,height*.001)*smooth(start,end,range*.001):1
      if(!hand.ground)assert(height>4700,'Ground left before the orbital view could replace it')
      if(range<=5800)assert.equal(hand.share,0,'The low view still carries an orbital fade')
      if(hand.share>0&&hand.share<1)stats[destination===4?'rise':'fall']++
      if(previous){
        stats.turn=Math.max(stats.turn,angle(previous.nose,view.nose))
        stats.step=Math.max(stats.step,Math.abs(hand.share-previous.share))
        stats.centre=Math.max(stats.centre,Math.abs(centre-previous.centre))
        assert((destination===4?1:-1)*(height-previous.height)>-0.01,'Orbiting lens dipped during a continuous zoom')
      }
      previous={centre,height,share:hand.share,nose:view.nose}
      if(level===destination){stats.duration=Math.max(stats.duration,i/hz);break}
    }
    assert.equal(route.level,destination)
  }
  return stats
}
test('the first trip to orbit and back retains depth and never looks through the planet',()=>{
  for(const hz of [10,15,30,60,120]){
    for(const az of [0,.85,1.2,2.5,3.1,3.9,4.8,5.8]){
      const s=travel(hz,az)
      const why=JSON.stringify({hz,az,...s})
      assert(s.rise>=hz*.5&&s.fall>=hz*.5,why)
      assert(s.step<=1.8/hz&&s.centre<=6/hz&&s.turn<=330/hz,why)
      assert(s.duration<3.4,why)
    }
  }
})
test('a cold atlas cannot drop the surface, swallow a reversal or force an extra gesture',()=>{
  const r=navigation()
  r.go(4)
  for(let i=0;i<240;i++){
    const state=r.step(1/60,false,false)
    assert(r.wantsMap&&state.level<=lenses.far&&state.destination===4)
  }
  assert.equal(r.level,3)
  r.go(2)
  assert(!r.wantsMap)
  assert(r.step(1/60,false,false).level<3)
  r.go(4)
  for(let i=0;i<220;i++)r.step(1/60,false,i>12)
  assert.equal(r.level,4)
  r.go(2,true)
  r.go(4)
  assert.equal(r.step(1/30,true,false).level,3)
  assert.equal(r.step(1/30,true,true).level,4)
})
test('optical weight follows range in both directions while the flight state keeps tracking altitude',()=>{
  const step=createHandover()
  const picture=(range,altitude=7210)=>step({height:altitude,range,standing:true,mapped:true,seconds:1/30})
  for(let i=0;i<100;i++)picture(52)
  const ranges=[52,3600,5800,5810,7200,10500,11000,11900,12400,14099,14100,15000,5000000]
  const snapshots=ranges.map(r=>picture(r))
  for(let i=ranges.length-1;i>=0;i--)assert.deepEqual(picture(ranges[i]),snapshots[i])
  for(let i=0;i<150;i++)picture(5000000,7210-i*40)
  assert.deepEqual(picture(70,1210),{share:0,ground:true})
})
test('the zoom join and near orbit are continuous above high terrain and from either hemisphere',()=>{
  const hill=(x,z)=>-133+Math.min(3720,.81*Math.hypot(x,z))
  for(const altitude of [133,4850,11_910,125_000,500_000]){
    for(const beta of [.19,1.34,2.87]){
      const lens={...island,beta}
      for(const aspect of [.56,16/9])for(const alpha of [.15,1.7,3.28,5.4]){
        const map={...mapLens(),alpha,beta:.76}
        for(const at of [3,3.18,3.54,lenses.nearOrbit]){
          const a=picture(at-1e-7,map,lens,altitude,hill,aspect)
          const b=picture(at+1e-7,map,lens,altitude,hill,aspect)
          assert(a.height>0&&b.height>0)
          assert(Math.abs(b.height-a.height)<8,JSON.stringify({altitude,beta,aspect,at,a:a.height,b:b.height}))
          assert(angle(a.view.nose,b.view.nose)<.06)
          assert(angle(a.view.roof,b.view.roof)<.06)
        }
      }
    }
  }
})
