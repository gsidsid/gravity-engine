import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { initSync, airframe, debris } from '../src/pkg/gravity.js'
import { add, cross, mag, scale, sub, zero } from '../src/sandbox/simulation/frames.ts'
import { installation, powered, separation, translate, valvePowers } from '../src/sandbox/simulation/installation.ts'
import { validDebris } from '../src/sandbox/simulation/debris.ts'

// A tug with two identical pontoons. Its drawing origin can be anywhere.
// No stock vehicle, cockpit, damage record or actuator layout is required.
const unit=(part,at_m,force_n)=>({part,at_m,force_n,exhaust_m_s:500})
const pontoons=z=>({
  parts:[{mass_share:1},{mass_share:1}],
  centers_m:[[0,0,z-2],[0,0,z+2]],
  gyration_m2:[[1,1,1],[1,1,1]],
})
const kit=z=>({
  main:[unit(1,[0,0,z+2],[1000,0,0])],
  lift:[unit(0,[0,0,z-2],[0,300,0])],
  attitude:[{...unit(1,[0,0,z+2],[0,-100,0]),command:[1,0,0]}],
  trim:[unit(0,[0,0,z-2],[250,0,0])],
  fuel:[{part:0,share:1},{part:1,share:1}],
})
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' vs '+b)
const same=(a,b)=>near(mag(sub(a,b)),0)
const open=()=>({damage:0,soot:0,from:zero})

test('an intact asymmetric tug turns about its own mass centre at any drawing origin',()=>{
  for(const z of [0,-26,70]){
    const fit=installation(pontoons(z),undefined,800,1000,kit(z))
    same(fit.center,[0,0,z])
    same(fit.rotational,[5000,5000,1000])
    const burn=powered(fit,.6,.5,[0,0])
    same(burn.force,[600,150,0])
    same(burn.torque,[300,1200,0])
    same(burn.acceleration,[.06,.24,0])
    near(burn.throttle,.6)
    near(burn.upward,.5)
    near(burn.flow,1.5)
    same(fit.couples[0].force,[0,-100,0])
    same(fit.couples[0].axis,[.04,0,0])
    near(fit.couples[0].flow,.2)
    assert.deepEqual(valvePowers([1,0,0],fit),[1])
    const trim=translate(fit,[200,0,0])
    same(trim.response.force,[200,0,0])
    same(trim.response.axis,[0,-.08,0])
  }
})

test('a missing mount or tank owner cannot supply phantom thrust',()=>{
  for(const patch of [
    d=>d.main[0].part=2, d=>d.lift[0].exhaust_m_s=0, d=>d.attitude[0].part=-1,
    d=>d.trim[0].force_n[0]=NaN, d=>d.fuel[1].part=2, d=>d.fuel[1].share=-2,
  ]){
    const design=kit(0)
    patch(design)
    assert.throws(()=>installation(pontoons(0),undefined,800,1000,design),/installation/)
  }
  assert.throws(()=>installation(pontoons(0),{parts:[open()]},800,1000,kit(0)),/wear/)
})

test('a physical attitude valve can belong to only one signed axis',()=>{
  for(const command of [undefined,[1,1,0],[2,0,0],[1,0,-.5],[0,0,0],[0,.5,0]]){
    const design=kit(0)
    design.attitude[0].command=command
    assert.throws(()=>installation(pontoons(0),undefined,800,1000,design),/installation/)
  }
  // Two distinct canted nozzles may still serve the same signed command.
  const design=kit(0)
  design.attitude.push({...unit(0,[0,0,-2],[0,100,50]),command:[1,0,0]})
  const fit=installation(pontoons(0),undefined,800,1000,design)
  same(fit.couples[0].force,[0,0,50])
  near(fit.couples[0].flow,(100+Math.hypot(100,50))/500)
  assert.deepEqual(valvePowers([1,1,0],fit),[1,1])
})

test('lift redistribution follows the actual grid across translations and mount loss',()=>{
  for(const z of [0,5,-20]){
    const design=kit(z),frame=pontoons(z),x=-2*z
    design.lift.push(unit(1,[0,0,z+2],[0,300,0]))
    for(const p of frame.centers_m)p[0]=x
    for(const m of design.lift)m.at_m[0]=x
    // Both ports lie at the same fore/aft station, so the pitch request
    // cannot change the net thrust or the roll redistribution.
    const order=[.4,.5]
    const fit=installation(frame,undefined,800,1000,design)
    const full=powered(fit,0,.5,[0,0],order)
    assert.deepEqual(full.lift,[.25,.75])
    same(full.force,[0,300,0])
    same(full.torque,[-300,0,0])
    near(full.flow,.6)
    const worn=installation(frame,{parts:[open(),{...open(),damage:.5}]},800,1000,design)
    const reduced=powered(worn,0,.375,[0,0],order)
    assert.deepEqual(reduced.lift,[.25,.375])
    same(reduced.force,[0,187.5,0])
    same(reduced.torque,[-75,0,0])
    near(reduced.flow,.375)
    for(const side of [0,1]){
      const parts=[open(),open()]
      parts[side].away=1
      const one=installation(frame,{parts,shed:.5},800,500,design)
      const burn=powered(one,0,.25,[0,0],order)
      near(burn.lift[side],0)
      near(burn.lift[1-side],full.lift[1-side])
      same(burn.force,[0,300*full.lift[1-side],0])
      same(burn.torque,zero)
    }
    // Unequal ratings and a second port on the same part must also sum
    // to the collective until an individual port reaches its stop.
    design.lift.push(unit(1,[x,0,z+1],[0,600,0]))
    const compound=installation(frame,undefined,800,1000,design)
    const firing=powered(compound,0,.5,[0,0],order)
    same(firing.lift,[.25,.65,.55])
    same(firing.force,[0,600,0])
    near(firing.flow,1.2)
    same(firing.torque,[-570,0,0])
  }
})

test('a severed pontoon carries its own engine and tank away from the surviving controls',()=>{
  const design=kit(6)
  const parts=[open(),{...open(),away:1}]
  const live=installation(pontoons(6),undefined,800,1000,design)
  const demand=powered(live,.8,.25,[0,0])
  const split=separation(design,undefined,parts,200,demand,[0,0])
  near(split.retained,100)
  assert.equal(split.outlets.length,1)
  same(split.outlets[0].force_n,[800,0,0])
  near(split.outlets[0].fuel_kg,100)
  const cut=installation(pontoons(6),{parts,shed:.5},800,500,design)
  same(cut.center,[0,0,4])
  same(cut.rotational,[500,500,500])
  const burn=powered(cut,1,1,[0,0])
  same(burn.force,[0,300,0])
  same(burn.torque,zero)
  near(burn.flow,.6)
  near(burn.throttle,0)
  near(burn.upward,1)
  assert.deepEqual(valvePowers([1,0,0],cut),[0])
  same(cut.couples[0].axis,zero)
  near(cut.couples[0].flow,0)
  same(translate(cut,[200,0,0]).response.axis,zero)
})

test('a canted lift port keeps its local thrust axis through gimbal, release and partial throttle',()=>{
  const design=kit(0),port=design.lift[0]
  port.force_n=[-300,400,0]
  design.fuel=[{part:0,share:3},{part:1,share:1}]
  const fit=installation(pontoons(0),undefined,800,1000,design)
  same(fit.center,[0,0,-.2])
  same(fit.rotational,[4960,4960,1000])
  const nominal=powered(fit,0,.5,[0,0])
  same(nominal.force,[-150,200,0])
  const vanes=[.2,-.15]
  const firing=powered(fit,0,.5,vanes)
  near(mag(firing.force),500*firing.lift[0])
  same(firing.torque,cross(sub(port.at_m,fit.center),firing.force))
  const split=separation(design,undefined,[{...open(),away:1},open()],200,firing,vanes)
  same(split.outlets[0].force_n,firing.force)
  near(split.outlets[0].fuel_kg,150)
  near(split.retained,50)
  // Same offset in a heavier tug changes the acceleration, never the valve rating.
  const laden=installation(pontoons(0),undefined,1600,2000,design)
  same(laden.couples[0].axis,scale(fit.couples[0].axis,.5))
  same(laden.couples[0].force,fit.couples[0].force)
})

test('the convex solver burns the released tug motor at its last opening and coasts after cutoff',()=>{
  initSync({module:readFileSync(new URL('../src/pkg/gravity_bg.wasm',import.meta.url))})
  const parts=[-2,2].map(z=>({mass_share:1,points_m:Array.from({length:8},(_,i)=>
    [i&1?1:-1,i&2?.5:-.5,z+(i&4?.5:-.5)])}))
  const frame={parts,...JSON.parse(airframe(JSON.stringify(parts)))}
  const design=kit(0)
  design.main[0].at_m=[-1,.3,2]
  const fit=installation(frame,undefined,800,801,design)
  const wear=[open(),{...open(),away:1}]
  const position_m=[6_710_000,0,0]
  const still={position_m,velocity_m_s:zero,attitude_xyzw:[0,0,0,1]}
  const run=fields=>JSON.parse(debris(JSON.stringify({
    parts,wear,time_s:0,from:still,to:still,omega_rad_s:zero,dry_kg:800,
    mass_kg:400.5,inertia_kg_m2:fit.rotational[0],...fields,
  }))).debris
  const release=throttle=>{
    const demand=powered(fit,throttle,0,[0,0])
    const {outlets}=separation(design,undefined,wear,1,demand,[0,0])
    return run({release:true,step_s:0,outlets})
  }
  const travel=(rows,dt)=>run({step_s:dt,debris:rows})
  const live=release(.5),idle=release(0)
  assert.equal(live.length,1)
  same(live[0].center_m,[0,0,2])
  near(live[0].outlets[0].fuel_kg,.5)
  const half=travel(live,.25)
  near(half[0].outlets[0].fuel_kg,.25)
  assert.ok(half[0].spin_rad_s[2]<-.2)
  const hot=travel(half,.5),cold=travel(idle,.75)
  assert.ok(!hot[0].outlets?.length)
  near(cold[0].outlets[0].fuel_kg,.5)
  const dv=sub(hot[0].velocity_m_s,cold[0].velocity_m_s)
  assert.ok(dv[0]>.60&&dv[0]<.63)
  const coast=travel(hot,.25),reference=travel(cold,.25)
  assert.ok(mag(sub(sub(coast[0].velocity_m_s,reference[0].velocity_m_s),dv))<1e-5)
  assert.deepEqual(travel(structuredClone(half),.5),hot)
})

test('a spinning tank and its motor keep their first moment through release, burn and replay',()=>{
  initSync({module:readFileSync(new URL('../src/pkg/gravity_bg.wasm',import.meta.url))})
  const parts=[-4,1,2].map(z=>({mass_share:1,points_m:Array.from({length:8},(_,i)=>
    [i&1?1:-1,i&2?.5:-.5,z+(i&4?.5:-.5)])}))
  parts[2].on=1
  const frame={parts,...JSON.parse(airframe(JSON.stringify(parts)))}
  const design={
    main:[unit(2,[0,0,2],[1000,0,0])],lift:[],attitude:[],
    fuel:[{part:0,share:1},{part:1,share:3}],
  }
  const loaded=installation(frame,undefined,600,1000,design,400)
  const wear=[open(),{...open(),away:1},{...open(),away:1}]
  const demand=powered(loaded,.5,0,[0,0])
  const {retained,outlets}=separation(design,undefined,wear,400,demand,[0,0])
  const left=installation(frame,{parts:wear,shed:2/3},600,200+retained,design,retained)
  const position_m=[6_710_000,0,0],omega_rad_s=[0,1,0]
  const still={position_m,velocity_m_s:zero,attitude_xyzw:[0,0,0,1]}
  const run=fields=>JSON.parse(debris(JSON.stringify({
    parts,wear,time_s:0,from:still,to:still,omega_rad_s,dry_kg:600,mass_kg:300,
    inertia_kg_m2:left.rotational[0],step_s:0,...fields,
  }))).debris
  const release=run({release:true,outlets})
  const [pod]=release
  assert.equal(retained,100)
  near(pod.outlets[0].fuel_kg,300)
  assert.deepEqual(pod.outlets[0].tanks,[[1,1]])
  const combined=(a,b)=>add(scale(a,.3),scale(b,.7))
  same(combined(left.center,sub(pod.at_m,position_m)),loaded.center)
  same(combined(cross(omega_rad_s,left.center),pod.velocity_m_s),cross(omega_rad_s,loaded.center))
  same(pod.center_m,[0,0,900/700])
  const advance=rows=>run({debris:rows,step_s:1})
  const later=advance(release)
  same(later[0].center_m,[0,0,899/699])
  assert.ok(validDebris(later,wear))
  assert.deepEqual(advance(later),advance(structuredClone(later)))
  const nearlyDry=run({release:true,outlets:[{...outlets[0],fuel_kg:.25}]})
  const spent=advance(nearlyDry)
  assert.ok(!spent[0].outlets?.length)
  same(spent[0].center_m,[0,0,1.5])
  const dual={...design,fuel:[{part:0,share:1},{part:1,share:1},{part:2,share:2}]}
  const feed=separation(dual,undefined,wear,400,demand,[0,0])
  const balanced=run({release:true,outlets:feed.outlets})
  same(balanced[0].center_m,[0,0,1100/700])
  assert.deepEqual(balanced[0].outlets[0].tanks,[[1,1/3],[2,2/3]])
  for(const tanks of [[[0,1]],[[1,.8]],[[1,.5],[1,.5]],[[1,-1],[2,2]],[]]){
    const invalid=structuredClone(later)
    invalid[0].outlets[0].tanks=tanks
    assert.ok(!validDebris(invalid,wear))
    assert.throws(()=>advance(invalid))
  }
})
