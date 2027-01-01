// All checks use the production convex hull and web worker. Synthetic
// loads are applied through the hardware authority to isolate a single
// installation before the free-flight integrations below.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { initSync, hardware, steer, airframe } from '../src/pkg/gravity.js'
import { launchParameters } from '../src/sandbox/simulation/launch.ts'
import { airframeOf } from '../src/sandbox/simulation/airModel.ts'
import { add, align, angle, cross, mag, rotate, sub, dot, body, scale, zero, initialPose } from '../src/sandbox/simulation/frames.ts'
import { engines } from '../src/sandbox/avionics/vehicle.ts'
import { detached } from '../src/sandbox/simulation/fragments.ts'
import { globe } from '../src/sandbox/simulation/body.ts'
import { jetShare } from '../src/sandbox/simulation/airframe.ts'
import { dryOf, PODS, preset, saveFrame, validSave, canDepart } from '../src/sandbox/simulation/schema.ts'
import { installation, powered, valvePowers, wrench, kestrel, separation, translate, trimPorts, liftReserve } from '../src/sandbox/simulation/installation.ts'
import { delivered } from '../src/sandbox/optics/nozzles.ts'
import { damageReport } from '../src/sandbox/avionics/damage.ts'
import { flightMonitor } from '../src/sandbox/avionics/alerts.ts'

initSync({module:readFileSync(new URL('../src/pkg/gravity_bg.wasm',import.meta.url))})
let answer
const old=globalThis.self
globalThis.self={postMessage(v){ if(v.kind!=='landing')answer=structuredClone(v) }}
after(()=>{if(old===undefined)delete globalThis.self;else globalThis.self=old})
await import('../src/sandbox/simulation/flight.worker.ts')

async function request(command){
  answer=undefined
  await globalThis.self.onmessage({data:structuredClone(command)})
  assert.equal(answer?.kind,'tick',answer?.message)
  const t=answer.tick
  assert.ok(validSave(saveFrame(t)), 'flight stays checkpointable')
  return t
}
const frame=airframeOf()
const dry=12600
const frameParts=frame.parts
const pristine=()=>frameParts.map(()=>({damage:0,soot:0,from:zero}))
const near=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b)
function harm(part,energy_j,prior,step_s=0){
  const hit={part,energy_j,speed_m_s:110,normal:[-1,0,0],at_m:frame.centers_m[part],width_m:.3,kind:'structure'}
  return JSON.parse(hardware(JSON.stringify({
    drive:'kestrel',prior,parts:frameParts,dry_kg:dry,step_s,nose:[1,0,0],roof:[0,1,0],velocity_m_s:zero,
    heat_w:0,dynamic_pressure_pa:0,fuel_kg:1000,burned_kg:0,coating_kg:0,ablated_kg:0,
    hits:energy_j?[hit]:[],
  })))
}
const fire=(dt,axes=zero,throttle=1,assist=false)=>request({kind:'pilot',dt,axes,throttle,assist,samples:false})
const reset=()=>request({kind:'reset',setup:{...preset('station'),vehicle:'kestrel'}})
const restore=t=>request({kind:'restore',save:saveFrame(t)})

async function forecast(dv,delay=75,throttle=1){
  answer=undefined
  await globalThis.self.onmessage({data:{kind:'plan',revision:1,spec:{scope:'orbit',dv,delay,throttle}}})
  assert.equal(answer?.kind,'forecast',answer?.message)
  return answer
}

test('orbit planning weighs only the attached ship throughout the coast and finite burn',async()=>{
  const base=await request({kind:'reset',setup:{...preset('raise'),vehicle:'kestrel',shield:210}})
  const hardware=harm(17,1e7)
  const t=await restore({...base,hardware})
  const {mainExhaust,mainN}=engines(t.setup)
  const fuel=t.craft.state.fuel_kg
  const mass=dryOf(t.setup,t.hardware)+t.setup.shield+fuel
  assert.ok(t.hardware.shed>0)
  const velocity=30
  const spent=mass*(1-Math.exp(-velocity/mainExhaust))
  for(const throttle of [1,.1]){
    const {craft,maneuver:m}=await forecast([velocity,0,0],75,throttle)
    const duration=spent*mainExhaust/(throttle*mainN*t.hardware.thrust_fraction)
    assert.ok(m.enough,m.reason)
    near(m.point.fuel_kg,fuel)
    near(m.duration,duration,1e-5)
    near(craft.state.fuel_kg,fuel-spent,1e-5)
    near(t.craft.delta_v_m_s-craft.delta_v_m_s,velocity,1e-5)
    assert.equal(duration>50,throttle===.1,'exercise both the analytic and thermal trials')
  }
  const current=await fire(0,zero,0)
  assert.deepEqual(current.craft.state,t.craft.state)
  assert.deepEqual(current.hardware,t.hardware)
  assert.equal(current.pose.rcs_kg,t.pose.rcs_kg)
})

test('the orbital turn estimate follows the actual surviving jets and their cockpit feed',async()=>{
  const base=await request({kind:'reset',setup:{...preset('raise'),vehicle:'kestrel'}})
  const normal=[0,0,30]
  const intact=(await forecast(normal)).maneuver.slew_s
  assert.ok(intact>0)
  const t=await restore({...base,hardware:harm(17,1e7)})
  assert.ok(t.pose.rcs_kg>0)
  await request({kind:'systems',settings:{...t.systems.switches,rcs:false}})
  assert.equal((await forecast(normal)).maneuver.slew_s,null)
  assert.equal((await forecast([10,0,0],0)).maneuver.slew_s,0)
  const start=await request({kind:'systems',settings:{...t.systems.switches,rcs:true}})
  const {maneuver:m}=await forecast(normal)
  assert.notEqual(m.slew_s,intact)
  let pilot=start,settled=0,time=null
  assert.equal(start.hardware.rcs_fraction,1,'the cabin regulator is intact')
  for(let i=1;i<=600;i++){
    pilot=await fire(.05,align(pilot.pose,m.direction),0,true)
    const error=angle(body(pilot.pose).nose,m.direction)
    settled=error<=.24&&mag(pilot.pose.omega_rad_s)<=.010?settled+1:0
    if(settled===4){time=i/20;break}
  }
  assert.ok(pilot.pose.rcs_kg<start.pose.rcs_kg)
  assert.equal(m.slew_s,time)
})

test('available lift follows mounted valves, feed pressure and asymmetric motor ratings',()=>{
  const h=harm(17,1e7)
  assert.ok(h.thrust_fraction<.7)
  near(liftReserve(h),installation(frame,h,dry,dry).liftReserve)
  const lift=kestrel.lift.slice(0,2).map((m,i)=>({...m,part:i?4:17,force_n:[0,i?2e4:6e4,0]}))
  const kit={...kestrel,lift}
  const worn={...h,pod:{...h.pod,integrity:.8}}
  near(liftReserve(worn,kit),.2)
  near(liftReserve(worn,kit),installation(frame,worn,dry,dry,kit).liftReserve)
  near(liftReserve({...h,failed:true}),0)
})

test('the combined mass centre coasts through a separation, turn and two return impacts',async()=>{
  const base=await reset(),h=harm(17,150000)
  const valves={main:kestrel.main.map(()=>0),lift:kestrel.lift.map(()=>0)}
  for(const fuel_kg of [0,3100]){
    const state={...base.craft.state,fuel_kg}
    const whole=dry+fuel_kg
    const intact={...base,craft:{...base.craft,state}}
    await restore(intact)
    const reference=await fire(1.5,zero,0)
    const {retained,outlets}=separation(kestrel,undefined,h.parts,fuel_kg,valves,[0,0])
    near(fuel_kg-retained,.005*fuel_kg)
    for(const omega_rad_s of [[0,1,0],[1,0,0],[0,0,1],[0,-2.1,0]]){
      const pose={...base.pose,omega_rad_s}
      const {debris}=detached(base.setup,JSON.stringify(frameParts),state,state,pose,pose,whole,h.parts,undefined,{outlets})
      assert.equal(debris.length,1)
      const split=await restore({...base,pose,hardware:h,debris,craft:{...base.craft,state:{...state,fuel_kg:retained}}})
      const advanced=await fire(1.5,zero,0)
      // At negative yaw the wing comes back across the rotating ship.
      // Internal impacts change both spins without changing total momentum.
      if(omega_rad_s[1]<0){
        assert.equal(advanced.hardware.marks.length,3)
        assert.equal(advanced.debris.length,1)
        assert.ok(Math.abs(advanced.pose.omega_rad_s[1]-omega_rad_s[1])>.1)
        await restore(split)
        const replay=await fire(1.5,zero,0)
        assert.deepEqual(replay.craft.state,advanced.craft.state)
        assert.deepEqual(replay.pose,advanced.pose)
        assert.deepEqual(replay.debris,advanced.debris)
        assert.deepEqual(replay.hardware,advanced.hardware)
      }
      for(const [ship,expected] of [[split,intact],[advanced,reference]]){
        const s=ship.craft.state,r=expected.craft.state,d=ship.debris[0]
        const kg=dryOf(ship.setup,ship.hardware)+s.fuel_kg
        const loose=dry*d.parts.reduce((m,i)=>m+frameParts[i].mass_share,0)/100+
          (d.outlets??[]).reduce((m,o)=>m+o.fuel_kg,0)
        near(kg+loose,whole)
        const a=ship.pose.attitude_xyzw,c=installation(frame,h,dry,kg).center
        const error=(current,local,free,want)=>mag(add(
          scale(add(sub(current,want),rotate(a,local)),kg/whole),scale(sub(free,want),loose/whole)))
        near(error(s.position_m,c,d.at_m,r.position_m),0,1e-6)
        near(error(s.velocity_m_s,cross(ship.pose.omega_rad_s,c),d.velocity_m_s,r.velocity_m_s),0,1e-6)
      }
    }
  }
})

test('the flight deck distinguishes newly lost hardware from a silenced earlier strike',async()=>{
  const t=await reset(),monitor=flightMonitor()
  const warning=h=>monitor.sample({...t,hardware:h}).find(a=>a.code==='damage')
  assert.equal(warning(t.hardware),undefined)
  const left=harm(17,1e7)
  const a=warning(left)
  assert.match(a.title,/Left wing.*Left engine lost/)
  assert.ok(a.urgent)
  monitor.silence()
  assert.equal(warning(left).acknowledged,true)
  const both=harm(18,1e7,left)
  const b=warning(both)
  assert.match(b.title,/Both wings.*Outer engines lost/)
  assert.equal(b.acknowledged,false)
  const report=damageReport(both)
  assert.equal(report.main,16)
  assert.equal(report.jets,kestrel.attitude.filter(m=>!both.parts[m.part].away).length)
  assert.equal(report.items.find(p=>p.label==='Both rudders')?.lost,true)
  assert.ok(!report.items.some(p=>p.label==='Centre engine'))
})

test('arbitrary mount position controls both translation and moment about the actual mass centre',()=>{
  const nozzle={part:1,at_m:[0,2,0],force_n:[150,0,0],exhaust_m_s:300}
  const opposed={...nozzle,part:2,at_m:[0,-2,0],force_n:[-150,0,0]}
  const both=wrench([nozzle,opposed],[1,1],zero)
  assert.deepEqual(both,{force:zero,torque:[0,0,-600],flow:1})
  const remaining=wrench([nozzle,opposed],[1,0],[0,1,0])
  assert.deepEqual(remaining,{force:[150,0,0],torque:[0,0,-150],flow:.5})
})

test('separation transfers only fuel in physically connected tanks and keeps the commanded valve opening',()=>{
  const booster={part:2,at_m:[-3,0,5],force_n:[8000,0,0],exhaust_m_s:2000}
  const kit={main:[booster],lift:[],attitude:[],fuel:[{part:0,share:8},{part:1,share:2}]}
  const after=pristine()
  after[1].away=1;after[2].away=1
  const split=power=>separation(kit,undefined,after,100,{main:[power],lift:[]},[0,0])
  const {retained,outlets}=split(.6)
  assert.equal(retained,80)
  assert.equal(outlets[0].fuel_kg,20)
  assert.equal(outlets[0].force_n[0],4800)
  assert.equal(split(0).outlets[0].force_n[0],0)
  after[1].away=2
  assert.ok(split(1).outlets.every(o=>mag(o.force_n)===0),'a severed feed cannot keep a nozzle running')
  assert.deepEqual(separation(kit,after,after,80,{main:[1],lift:[]},[0,0]),{outlets:[],retained:80})
})

test('mass shares, attachment graphs and ratings are checked before compiling a flight',()=>{
  assert.equal(frameParts.length,19)
  near(frameParts.reduce((n,p)=>n+p.mass_share,0),100)
  assert.equal(frame.centers_m.length,frameParts.length)
  const attempt=patch=>()=>airframe(JSON.stringify(frameParts.map((p,i)=>i===0?{...p,...patch}:p)))
  for(const patch of [{on:0},{on:999},{mass_share:-1},{mass_share:undefined},{release_j_kg:5},{thrust_share:0}])
    assert.throws(attempt(patch))
  const cycle=structuredClone(frameParts)
  cycle[1].on=9
  assert.throws(()=>airframe(JSON.stringify(cycle)))
})

test('pressure hull, cockpit, tank and destruction of the last engine are terminal, fairings are expendable',()=>{
  for(const [id,expected] of [[2,'tank'],[4,'hull'],[5,'cockpit']]){
    const result=harm(id,dry*frameParts[id].mass_share*4+1)
    assert.equal(result.failure,expected,'part '+id)
    assert.equal(result.thrust_fraction,0);assert.equal(result.rcs_fraction,0)
    const saved=harm(id,0,{...result,failed:false,failure:undefined})
    assert.equal(saved.failure,expected,'zero-time replay retains physical failure')
  }
  assert.equal(harm(8,dry*4+1).failed,false)
  const left=harm(17,1e7),both=harm(18,1e7,left)
  assert.ok(left.thrust_fraction>.55&&left.thrust_fraction<.59)
  assert.ok(both.thrust_fraction>.15&&both.thrust_fraction<.17&&!both.failed)
  assert.equal(harm(0,1e6,both).failure,'engine')
})

test('shearing one engine removes its load path, local jets, wing, fin and hinges, without collateral hull damage',()=>{
  const h=harm(17,1e7),attached=h.parts.map((p,i)=>p.away?i:-1).filter(i=>i!==-1)
  assert.deepEqual(attached,[9,11,13,15,17])
  for(const i of attached)assert.equal(h.parts[i].away,h.parts[17].away)
  for(const i of [0,2,4,5,6,18])assert.equal(h.parts[i].damage,0)
  const profile=installation(frame,h,dry,dry*(1-h.shed)+3100)
  assert.ok(profile.center[2]>0,'mass centre shifts to starboard')
  assert.deepEqual(profile.servos,[0,1,0,1])
  const load=powered(profile,h.thrust_fraction,.4,[0,0])
  assert.deepEqual(load.main.map(x=>Math.round(x)),[1,0,1])
  assert.ok(load.acceleration[1]>0)
  near(load.throttle,h.thrust_fraction)
  near(load.upward,.4)
  for(const axes of [[1,0,0],[0,1,0],[0,0,1]]){
    const valves=valvePowers(axes,profile)
    assert.ok(valves.some(n=>n>0))
    for (const [i,m] of kestrel.attitude.entries())if(m.part===17)assert.equal(valves[i],0)
  }
  assert.ok(profile.couples[0].flow<.5&&mag(profile.couples[0].force)>1000)
  assert.equal(harm(17,1e7,h).shed,h.shed)
})

test('mounted translation shares the gas cut with attitude jets and respects the remaining lever arms',()=>{
  assert.equal(trimPorts.length,4)
  const intact=wrench(trimPorts,[1,1,1,1],zero)
  near(mag(intact.torque),0);near(mag(intact.force),16000)
  for(const id of [17,18]){
    const hardware=harm(id,1e7)
    const profile=installation(frame,hardware,dry,12500)
    const {power,response}=translate(profile,[20000,0,0])
    near(power.reduce((s,p)=>s+p,0),3)
    assert.equal(power[trimPorts.findIndex(p=>p.part===id)],0)
    near(mag(response.force),12000)
    assert.ok(mag(response.axis)>.001)
    const gas=.001
    const q={attitude_xyzw:[0,0,0,1],omega_rad_s:zero,axes:[1,0,0],assist:false,step_s:.02,
      rcs_kg:gas,trim:response,couples:profile.couples}
    const end=JSON.parse(steer(JSON.stringify(q)))
    const roll=profile.couples[0],burn=gas/(roll.flow+response.flow)
    near(end.rcs_kg,0)
    near(end.trim_duty*q.step_s,burn)
    near(end.jets[0]*q.step_s,burn)
    end.omega_rad_s.forEach((w,i)=>near(w,(roll.axis[i]+response.axis[i])*burn))
  }
})

test('a velocity brake command in orbit cannot draw thrust from a severed manifold',async()=>{
  const base=await request({kind:'reset',setup:{...preset('raise'),vehicle:'kestrel'}})
  const drift=scale(body(base.pose).nose,-20)
  const brake={...base.systems,switches:{...base.systems.switches,brake:true},drift}
  const rates=[]
  for(const id of [17,18]){
    const t=await restore({...base,systems:brake,hardware:harm(id,1e7)})
    const next=await fire(.05,zero,0)
    const power=next.actuators.outlets.trim
    assert.equal(power[trimPorts.findIndex(p=>p.part===id)],0)
    near(mag(next.actuators.trim),.75)
    near(t.pose.rcs_kg-next.pose.rcs_kg,.05*12000/4100)
    rates.push(next.pose.omega_rad_s[1])
  }
  assert.ok(rates[0]*rates[1]<0)
})

test('a missing jet partner changes trajectory and consumes only available gas',()=>{
  const left=harm(17,1e7)
  const profile=installation(frame,left,dry,12500)
  const q={attitude_xyzw:[0,0,0,1],omega_rad_s:zero,axes:[1,0,0],assist:false,step_s:.02,rcs_kg:1}
  const clean=JSON.parse(steer(JSON.stringify(q)))
  const damaged=JSON.parse(steer(JSON.stringify({...q,couples:profile.couples})))
  assert.equal(clean.jet_force_n,undefined)
  assert.ok(mag(damaged.jet_force_n)>1000&&Math.abs(damaged.omega_rad_s[2])>1e-4)
  near(damaged.rcs_kg,1-q.step_s*profile.couples[0].flow)
  const empty=JSON.parse(steer(JSON.stringify({...q,couples:profile.couples,rcs_kg:.001})))
  near(empty.rcs_kg,0);near(mag(empty.jet_force_n)*q.step_s,mag(profile.couples[0].force)*.001/profile.couples[0].flow)
})

test('the assist measures control travel on the actual remaining assembly from the first stick command',async()=>{
  const original=await request({kind:'reset',setup:{...preset('entry'),vehicle:'kestrel'}})
  const at=async(speed,hardware,axes,assist=false,rcs=false)=>{
    const save=saveFrame(structuredClone(original))
    const r=globe.radius_m+4500
    save.craft.position_m=[r,0,0]
    save.craft.velocity_m_s=[0,speed+globe.spin_rad_s*r,0]
    save.pose=initialPose(save.craft,false,true)
    Object.assign(save.systems.switches,{rcs,mode:'off',level:false,hold:false,brake:false})
    if(hardware)save.hardware=hardware
    await request({kind:'restore',save})
    return fire(1/60,axes,0,assist)
  }
  const worn=harm(17,1e7)
  const without=harm(18,1e7,worn)
  const reduced={...original.hardware,parts:pristine()}
  reduced.parts[13].damage=.5
  for(const speed of [180,790]){
    const up=[0,0,1]
    const healthy=await at(speed,undefined,up)
    const partial=await at(speed,reduced,up)
    const left=await at(speed,worn,up)
    const bare=await at(speed,without,up)
    const a=healthy.air.airframe,b=partial.air.airframe,c=left.air.airframe,d=bare.air.airframe
    assert.ok(Math.abs(a.flaps_rad[0])>.2)
    near(b.flaps_rad[0],a.flaps_rad[0]*.5,.001)
    assert.ok(c.reach_m3[2]>0&&c.reach_m3[2]<a.reach_m3[2]*.95)
    assert.ok(b.reach_m3[2]>c.reach_m3[2]&&b.reach_m3[2]<a.reach_m3[2])
    assert.equal(c.flaps_rad[0],0)
    assert.deepEqual(d.reach_m3,zero)
    const pressure=healthy.air.dynamic_pressure_pa
    assert.equal(jetShare(frame,pressure,dry,d),1)
    const down=await at(speed,without,[0,0,-1])
    near(mag(sub(bare.pose.omega_rad_s,down.pose.omega_rad_s)),0)
    const counter=await at(speed,without,up,true,true)
    assert.ok(counter.pose.rcs_kg<original.pose.rcs_kg)
    assert.ok(mag(sub(counter.pose.omega_rad_s,bare.pose.omega_rad_s))>1e-4)
    const recovered=await at(speed,undefined,up)
    assert.deepEqual(recovered.air.airframe.reach_m3,a.reach_m3)
  }
})

test('loss of either nacelle reverses yaw under power in the actual pilot loop, while countersteering still works',async()=>{
  const base=await reset()
  for(const i of [17,18]){
    const hardware=harm(i,1e7)
    const t=await restore({...base,hardware})
    const right=i===17?1:-1
    const before=t.pose.rcs_kg
    const next=await fire(.125)
    assert.equal(next.hardware.failed,false)
    assert.ok(next.pose.omega_rad_s[1]*right>.07,JSON.stringify(next.pose))
    assert.equal(next.pose.rcs_kg,before)
    near(next.craft.thrust_n,200000*hardware.thrust_fraction,1e-5)
    near(next.actuators.outlets.main[i===17?1:0],0)
    assert.ok(dryOf(next.setup,next.hardware)<PODS[next.setup.pod].dry)
    await restore(t)
    const opposed=await fire(.125,[0,-right,0])
    assert.ok(opposed.pose.omega_rad_s[1]*right<next.pose.omega_rad_s[1]*right)
    assert.ok(opposed.pose.rcs_kg<before)
  }
})

test('jet force translates the craft in orbit, and no axis can leak a free impulse at zero gas',async()=>{
  const base=await reset()
  const hardware=harm(17,1e7)
  const t=await restore({...base,hardware})
  const coast=await fire(.1,zero,0)
  await restore(t)
  const turn=await fire(.1,[1,0,0],0)
  assert.ok(mag(sub(turn.craft.state.velocity_m_s,coast.craft.state.velocity_m_s))>.025)
  await restore({...t,pose:{...t.pose,rcs_kg:0}})
  const off=await fire(.1,[1,0,0],0)
  near(mag(sub(off.craft.state.velocity_m_s,coast.craft.state.velocity_m_s)),0,1e-6)
  near(mag(off.pose.omega_rad_s),0)
})

test('atmospheric lift programs cannot light an outlet or impart a free turn during an orbital coast',async()=>{
  const base=await reset()
  assert.ok(base.craft.altitude_m>120000)
  for(const hardware of [base.hardware,harm(7,10),harm(17,150000),harm(18,150000)]){
    const start=await restore({...base,hardware})
    const coast=await fire(.1,zero,0)
    for(const instruments of [{inhibit:true,ventral:1},{final:[0,0]}]){
      await restore(start)
      const tick=await request({kind:'pilot',dt:.1,axes:zero,throttle:0,assist:false,samples:false,instruments})
      assert.equal(tick.systems.lift,0)
      assert.equal(tick.actuators.ventral,0)
      assert.equal(delivered(tick).lift,0)
      assert.deepEqual(tick.pose,coast.pose)
      assert.deepEqual(tick.craft.state,coast.craft.state)
    }
  }
})

test('a light fairing scratch cannot change the moment of the four canted lift motors',async()=>{
  const base=await request({kind:'reset',setup:{...preset('spaceport'),vehicle:'kestrel',start:'air',height:310,weather:0,heading:0}})
  const scratched=harm(7,10)
  assert.ok(scratched.parts[7].damage>0&&scratched.parts[7].damage<.0001&&!scratched.shed)
  const instruments={inhibit:true,ventral:.6,trim:scale(body(base.pose).nose,10)}
  const steerLift=async hardware=>{
    let tick=await restore({...base,hardware})
    for(let i=0;i<30;i++){
      tick=await request({kind:'pilot',dt:1/60,axes:zero,throttle:0,assist:false,samples:false,instruments})
    }
    assert.ok(tick.actuators.vanes[0]>.33)
    assert.ok(tick.actuators.balance[0]<-.25)
    assert.ok(tick.craft.state.fuel_kg<base.craft.state.fuel_kg)
    return tick
  }
  const whole=await steerLift(base.hardware)
  const marked=await steerLift(scratched)
  near(mag(sub(whole.pose.omega_rad_s,marked.pose.omega_rad_s)),0,1e-5)
  near(mag(sub(whole.craft.state.velocity_m_s,marked.craft.state.velocity_m_s)),0,1e-5)
  near(whole.craft.state.fuel_kg,marked.craft.state.fuel_kg,1e-5)
  // Genuine mass loss still moves the centre away from the thrust line.
  const lost=await steerLift(harm(17,150000))
  assert.ok(mag(sub(lost.pose.omega_rad_s,whole.pose.omega_rad_s))>.1)
})

test('closing and rearming the common RCS feed cannot replay an old roll or translation pulse',async()=>{
  const base=await request({kind:'reset',setup:{...preset('raise'),vehicle:'kestrel'}})
  const drift=scale(body(base.pose).nose,-20)
  const brake={...base.systems,switches:{...base.systems.switches,brake:true},drift}
  for(const axes of [zero,[1,0,0]]){
    await restore({...base,systems:brake,hardware:harm(17,1e7)})
    const pulse=await fire(.05,axes,0)
    const valve=mag(axes)?'jets':'trim'
    assert.ok(pulse.actuators.outlets[valve].some(v=>v>0))
    for(const rcs of [false,true]){
      const tick=await request({kind:'systems',settings:{...brake.switches,rcs}})
      assert.equal(tick.pose.rcs_kg,pulse.pose.rcs_kg)
      assert.deepEqual(tick.craft.state,pulse.craft.state)
      assert.deepEqual(tick.pose.omega_rad_s,pulse.pose.omega_rad_s)
      assert.deepEqual(tick.pose.jets,zero)
      assert.deepEqual(tick.actuators.trim,zero)
      assert.ok(tick.actuators.outlets[valve].every(v=>v===0))
      assert.deepEqual(delivered(tick).jets,zero)
      assert.deepEqual(delivered(tick).trim,zero)
    }
  }
})

test('older saved hulls acquire side engines without repairing old aft damage',async()=>{
  const t=await reset()
  const h={...t.hardware,parts:pristine().slice(0,17)}
  h.parts[0].damage=.25
  const s=await restore({...t,hardware:h})
  assert.equal(s.hardware.parts.length,19)
  for(const i of [17,18])near(s.hardware.parts[i].damage,.25)
  near(s.hardware.thrust_fraction,.75)
})

test('a World water approach, splashdown and power departure all use the same live flight',async()=>{
  const launch=launchParameters('?start=ditch&at=0,0,3.8&heading=0&weather=0&time=09:00','kestrel')
  assert.equal(launch.problem,undefined)
  let t=await request({kind:'reset',setup:launch.setup})
  const s=t.craft.state
  assert.ok(dot(body(t.pose).nose,s.position_m)>0)
  assert.equal(t.systems.gear,0)
  for(let i=0;i<135&&!t.air.landed&&!t.air.crashed;i++)t=await fire(.1,zero,0,true)
  assert.ok(t.air.ditching?.settled&&canDepart(t))
  assert.equal(t.craft.state.fuel_kg,s.fuel_kg)
  const parked=await restore(t)
  const up=await request({kind:'depart'})
  assert.ok(!up.air.landed&&!up.air.ditching&&!up.air.crashed&&!up.hardware.failed)
  assert.ok(up.craft.state.fuel_kg<parked.craft.state.fuel_kg)
  assert.ok(up.air.vertical_m_s>0)
})
