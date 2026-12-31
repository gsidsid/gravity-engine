// Run the real lens controller with the same local pose and physical globe
// radius as a pilot. No RAF, clock, shader warm-up or frame skipping.
import assert from 'node:assert/strict'
import test from 'node:test'
import {registerHooks} from 'node:module'
import {Vector3 as V, Quaternion as Q} from '@babylonjs/core/Maths/math.vector.js'
import {createHandover,horizonWeight,reachOf,trackingClarity} from '../src/sandbox/view/handover.ts'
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
const {dolly,mapLens,planetLens}=await import('../src/sandbox/view/dolly.ts')
const {orbitArc}=await import('../src/sandbox/view/orbitalZoom.ts')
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
function travel(hz,az,planet){
  const route=navigation(),step=createHandover(),dt=1/hz
  const target=planet?planetLens(az,1.2):mapLens(az)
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
      const {view,range,height}=picture(level,aperture,planet?island:{...island,alpha:az})
      const hand=step({height:133,range,standing:true,mapped:true,seconds:dt})
      const [start,end]=hand.reach??reachOf(hand.share)
      assert(end>start)
      // Centre ray through the ship, using the depth ramp from cloudsOverShader.
      // The moving hull itself is excluded from this ramp in the game.
      const centre=hand.ground?horizonWeight(height)*smooth(start,end,range*.001):1
      if(!hand.ground)assert(height>=6800,'Ground left before the orbital view could replace it')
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
  for(const hz of [10,15,30,60,120])for(const planet of [false,true]){
    for(const az of [0,.85,1.2,2.5,3.1,3.9,4.8,5.8]){
      const s=travel(hz,az,planet)
      const why=JSON.stringify({hz,az,planet,...s})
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

test('an opposite wheel gesture reverses a pending map even while its first chart is still loading',()=>{
  for(const charted of [false,true]){
    const r=navigation(3)
    const step=()=>r.step(1/60,false,charted)
    for(let i=0;i<4;i++)r.scroll(170)
    const beforeGoal=r.destination
    assert(beforeGoal>lenses.map&&beforeGoal<4)
    for(let i=0;i<24;i++)step()
    const before=r.level
    assert.equal(r.band,'ship')
    assert(r.wantsMap)
    r.scroll(170)
    assert(r.destination>beforeGoal)
    r.scroll(-170)
    assert(r.destination<before)
    assert(step().level<=before)
    for(let i=0;i<8;i++){r.scroll(-120);step()}
    for(let i=0;i<180;i++)step()
    assert(!r.wantsMap&&r.band==='ship'&&r.level<3)
  }
})
test('a half-degree drag or drift through the half-turn never reverses the running camera arc',()=>{
  const rad=home+133
  for(const motion of ['map','chase',535,2140]){
    const r=navigation(3),arc=orbitArc()
    const speed=typeof motion==='number'?motion:0
    const base=speed===535?3.997591855543588:speed===2140?3.9956794848888846:
      (motion==='map'?458:512)*Math.PI/360
    r.go(4)
    let previous
    for(let i=0;i<180;i++){
      const {level}=r.step(1/60)
      const longitude=i*speed/(rad*60)
      const frame=local([rad*Math.cos(longitude),rad*Math.sin(longitude),0])
      const map=planetLens(1.025,.76)
      const track={...island}
      if(speed)map.alpha=base
      else if(motion==='map')map.alpha=base+(level>3.56?Math.PI/360:0)
      else track.alpha=base+(level>3.42?Math.PI/360:0)
      const {view}=dolly(level,track,map,frame,pose,133,133,zero,16/9,false,()=>-133,undefined,arc)
      if(previous)for(const axis of ['roof','nose']){
        const turn=angle(previous[axis],view[axis])
        assert(turn<8,JSON.stringify({motion,level,turn,axis}))
      }
      previous=view
    }
  }
})

test('reversing a rapid swipe while still in an adjustable view immediately follows the wheel',()=>{
  for(const initial of [2,4])for(const charted of [true,false]){
    const r=navigation(initial),out=initial===2?1:-1
    for(let i=0;i<28&&(out===1?r.destination<=3:r.destination>=3.74);i++){
      r.scroll(174*out)
      r.step(1/60,false,charted)
    }
    const before=r.level
    assert(out===1?r.destination>3:r.destination<3.74)
    r.scroll(-174*out)
    assert(out*(r.step(1/60,false,charted).level-before)<0)
  }
})
test('an inertial drag crossing a complete turn never picks the opposite halfway rotation',()=>{
  for(const beta of [1.45,1.5,Math.PI/2]){
    const route=navigation(3),arc=orbitArc()
    route.go(4)
    const map={...mapLens(),beta,alpha:Math.PI/2}
    const track={...island,alpha:1.5*Math.PI-.02}
    let before,count=0,offset=0
    for(let i=0;i<180;i++){
      const {level,band}=route.step(1/60)
      if(level>3.19&&band==='ship'){
        if(count++<8)offset+=300/8/610
        track.alpha+=offset
        offset*=.9
      }
      const {view}=dolly(level,track,map,horizon,pose,133,133,zero,16/9,false,()=>-133,undefined,arc)
      if(before)assert(Math.max(angle(before.roof,view.roof),angle(before.nose,view.nose))<24)
      before=view
    }
  }
})
test('the same visible ground point never loses its full light when the lens crosses the horizon ramp',()=>{
  const seconds=1/60
  for(const alt of [133,3400,3900,4850,7410])for(const beta of [.925,1.34,2.7,3]){
    const r=navigation(),arc=orbitArc(),step=createHandover()
    const track={...island,beta},map=mapLens()
    step({height:alt,range:52,standing:true,mapped:true,seconds,preparing:true})
    const last=new Map()
    for(const target of [4,2]){
      r.go(target)
      for(let i=0;i<240;i++){
        const {level}=r.step(seconds)
        const {height,range,view,fov,factor}=dolly(level,track,map,horizon,pose,alt,alt,zero,16/9,false,()=>-alt,undefined,arc)
        const hand=step({height:alt,range,standing:true,mapped:true,seconds})
        const [start,end]=hand.reach??reachOf(hand.share)
        const eye=view.eye.scale(1/factor)
        for(const x of [-44000,-43000,-37250,-7000,-6000,-1000,0,3500,7000]){
          const ray=new V(x*Math.cos(track.alpha),-alt,x*Math.sin(track.alpha)).subtract(eye)
          const metres=ray.length()
          // Follow a fixed point on the tangent plane only while it is
          // in the vertical field and inside both local draws.
          const depth=V.Dot(ray,view.nose)
          if(depth<=0||metres<=80||metres>46000||Math.abs(V.Dot(ray,view.roof))>depth*Math.tan(fov/2)){
            last.delete(x)
            continue
          }
          const w=hand.ground?horizonWeight(height)*smooth(start,end,metres*.001):1
          if(last.has(x))assert(Math.abs(last.get(x)-w)<.13,JSON.stringify({alt,beta,x,w,prior:last.get(x)}))
          last.set(x,w)
        }
        if(level===target)break
      }
    }
  }
})

test('only the lifted external camera can see through a low cloud deck',()=>{
  for(const high of [0,120,7900]){
    for(const level of [1,1.72,2,3]){
      const {view}=picture(level,mapLens(),island,high)
      const lift=view.eye.y
      assert.equal(trackingClarity(lift,true),0)
      if(level<=2) assert.equal(trackingClarity(lift,false),0)
      if(level===3&&high===120) assert.ok(trackingClarity(lift,false)>.8)
    }
  }
  let last=0
  for(let h=-100;h<4000;h+=10){
    const next=trackingClarity(h,false)
    assert.ok(next>=last&&next-last<.01)
    last=next
  }
  assert.equal(last,1)
})
