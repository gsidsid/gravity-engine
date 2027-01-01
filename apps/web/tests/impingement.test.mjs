import test from 'node:test'
import assert from 'node:assert/strict'
import { trimPorts } from '../src/sandbox/simulation/installation.ts'
import { impingement } from '../src/sandbox/optics/impingement.ts'
import { exitPoint, layout } from '../src/sandbox/thrusters/layout.ts'
import { driftAt, shutterWake } from '../src/sandbox/optics/aerosol.ts'
import { observedAt } from '../src/sandbox/transmission/observation.ts'
import { airframe } from '../src/sandbox/transmission/loads.ts'

const h=Math.SQRT1_2, level=[0,0,-h,h], tail=[0,0,0,1]
const close=(actual,expected)=>assert.ok(Math.abs(expected-actual)<1e-6,`${actual} ≠ ${expected}`)
// Equatorial tangent frame. World +X is up, +Y east and -Z south.
function craft(attitude=level) {
  return {
    setup:{mission:'spaceport',vehicle:'kestrel'},
    craft:{state:{position_m:[6371000,0,0],fuel_kg:8100}},
    air:{thrust_n:0,support_m:4.1},
    pose:{attitude_xyzw:attitude,jets:[0,0,0],rcs_kg:57},
    actuators:{main:0,ventral:0,trim:[0,0,0],vanes:[0,0]},
    systems:{switches:{rcs:true}}
  }
}

test('a level VTOL fans four jets from the motor exits and follows the live vanes',()=>{
  const t=craft()
  t.actuators.main=1
  t.actuators.ventral=.68
  const hits=impingement(t,5.5,1)
  assert.equal(hits.length,4)
  for(const x of hits){
    assert.equal(x.kind,'lift')
    close(Math.abs(x.east),3.2)
    close(Math.abs(x.south),1.03)
    close(x.radius,.61+(5.5-2.65)*.139)
  }
  t.actuators.vanes=[.24,-.19]
  const angled=impingement(t,5.5,1)
  assert.equal(angled.length,4)
  angled.forEach((x,i)=>{
    close(x.east-hits[i].east,.24*(5.5-2.65))
    close(x.south-hits[i].south,-.19*(5.5-2.65))
    assert.ok(x.force<hits[i].force)
  })
})

test('the ventral motor differential changes pressure without moving the four outlets',()=>{
  const t=craft()
  t.actuators.ventral=.5
  t.actuators.vanes=[-.17,.08]
  const same=impingement(t,6,0)
  t.actuators.balance=[-.3,.2]
  const tilted=impingement(t,6,0)
  assert.equal(tilted.length,4)
  tilted.forEach((hit,i)=>{
    close(hit.force,same[i].force*[.9,.5,1.5,1.1][i])
    close(hit.east,same[i].east)
    close(hit.south,same[i].south)
  })
  t.actuators.balance=[1,0]
  const pair=impingement(t,6,0)
  assert.equal(pair.length,2)
  pair.forEach((hit,i)=>close(hit.force,2*same[i].force))
})

test('all sixteen torque nozzles kick only where their exhaust reaches the ground',()=>{
  const fired=new Set()
  const ports=layout()
  for(const axis of [0,1,2])for(const polarity of [1,-1])for(const up of [1,-1]){
    // Face one bank down, then invert the craft to exercise the other.
    const t=craft(axis===1?[0,up*h,0,h]:[0,0,-up*h,h])
    t.pose.jets[axis]=polarity
    const hits=impingement(t,8,0)
    const down=axis===1?2:1
    const active=ports.filter(p=>p.command[axis]===polarity&&p.direction[down]*up<0)
    assert.equal(hits.length,active.length)
    assert.ok(hits.length)
    active.forEach((p,i)=>{
      const exit=exitPoint(p), hit=hits[i]
      assert.equal(hit.kind,'jet')
      close(hit.east,axis===1?exit[1]:-up*exit[0])
      close(hit.south,axis===1?up*exit[0]:-exit[2])
      close(hit.radius,.169+(8+up*exit[down])*.139)
      assert.ok(hit.force>0 && hit.force<.032)
      fired.add(p)
    })
    t.pose.jets[axis]*=.25
    close(impingement(t,8,0)[0].force,.25*hits[0].force)
    assert.deepEqual(impingement(t,25,0),[])
  }
  assert.equal(fired.size,16)
})

test('translation and attitude commands can coexist with the four lift jets',()=>{
  const t=craft()
  t.actuators.ventral=1
  t.actuators.trim=[.25,.5,0]
  t.pose.jets=[.63,0,-.79]
  const all=impingement(t,5,0)
  assert.equal(all.length,4+3+4)
  const pods=all.slice(-4)
  for (const [i,hit] of pods.entries()) {
    const [x,,z]=trimPorts[i].at_m
    close(hit.east,2.5-x)
    close(hit.south,-z)
    assert.equal(hit.kind,'jet')
  }
  close(pods.reduce((sum,hit)=>sum+hit.east,0)/4,2.5)
  assert.ok(all.slice(4).every(p=>p.force<all[0].force*.2))
  t.systems.switches.rcs=false
  assert.deepEqual(impingement(t,5,0),all.slice(0,4))
  t.systems.switches.rcs=true
  t.pose.rcs_kg=0
  assert.deepEqual(impingement(t,5,0),all.slice(0,4))
  t.pose.rcs_kg=12
  t.hardware={rcs_fraction:0}
  assert.deepEqual(impingement(t,5,0),all.slice(0,4))
})

test('tail landing and legacy point-contact replay agree with the original support geometry',()=>{
  const t=craft(tail)
  t.actuators.main=.74
  const engines=impingement(t,13,0)
  assert.equal(engines.length,3)
  close(engines[0].south,-4.55)
  close(engines[1].south,4.55)
  close(engines[2].south,0)
  assert.ok(engines[2].force<engines[1].force*.5)
  assert.ok(impingement(t,33,1).every((hit,i)=>hit.force<engines[i].force && hit.radius>engines[i].radius))
  delete t.systems
  delete t.actuators
  delete t.air.support_m
  t.air.thrust_n=.74*200000
  assert.deepEqual(impingement(t,0,0),engines)
  t.air.thrust_n=0
  assert.deepEqual(impingement(t,0,1),[])
})

test('cutoff stops injection even with stale throttle and no surface receives a dead engine',()=>{
  const t=craft(tail)
  assert.deepEqual(impingement(t,14,1),[])
  t.actuators.main=1
  assert.equal(impingement(t,14,0).length,3)
  for(const field of ['landed','crashed','failed']){
    assert.deepEqual(impingement({...t,air:{...t.air,[field]:true}},14,1),[])
  }
  for(const distance of [-10,98,150,NaN,Infinity])assert.deepEqual(impingement(t,distance,1),[])
  assert.deepEqual(impingement({...t,hardware:{failed:true}},14,1),[])
  t.craft.state.fuel_kg=0
  assert.deepEqual(impingement(t,14,1),[])
})

test('door residue survives a stop, freezes while paused and cannot jump between lanes or replays',()=>{
  const wake=shutterWake()
  const initial=wake('F1',5,.52,.116,false)
  const after=wake('F1',5.12,.52,0,false)
  assert.ok(after>0 && after<initial)
  close(wake('F1',5.12,.52,.24,false),after)
  let dust=after
  for(let i=1;i<=80;i++){
    const next=wake('F1',5.12+.12*i,.52,0,false)
    assert.ok(next<dust)
    dust=next
  }
  assert.ok(dust<.00001)
  close(wake('F1',5,.52,.116,false),initial)
  assert.equal(wake('C4',5.1,.52,0,true),0)
  assert.ok(wake('C4',5.18,.55,.16,true)>0)
  assert.equal(wake('C4',5.22,.92,0,true),0)
  assert.ok(wake('C4',5.3,.93,.19,true)>0)
  assert.equal(wake('C4',7,.94,0,true),0)
})

test('a heavy door settles more slowly and the residual density is frame-rate independent',()=>{
  const residual=(hz,heavy)=>{
    const advance=shutterWake()
    advance('A',0,1,.142,heavy)
    let rate
    for(let k=1;k<=2*hz;k++)rate=advance('A',k/hz,1,0,heavy)
    return rate
  }
  close(residual(20,true),residual(120,true))
  close(residual(30,false),residual(90,false))
  assert.ok(residual(60,true)>residual(60,false))
})

test('a gust shifts a moving sheet locally, even on a long flight, with less transport under cover',()=>{
  const wind={wind_m_s:[12,2,-7],steady_m_s:[11,0,-5],transport_m:[1e5,0,-50000],turbulence_m_s:2}
  const a=driftAt(wind,9000,0),b=driftAt({...wind,wind_m_s:[15,1,-11]},9000,0)
  close(b.x-a.x,3*1.1)
  close(b.z-a.z,-4*1.1)
  assert.equal(a.east,12)
  assert.equal(a.south,-7)
  assert.equal(a.up,2)
  const covered=driftAt(wind,9000,1)
  assert.ok(Math.abs(covered.south)<Math.abs(a.south)*.2)
  assert.ok(covered.east>0&&covered.east<a.east*.2)
  assert.ok(driftAt({...wind,rain_mm_h:4},9000,0).loose<a.loose)
  assert.ok(driftAt({...wind,dust_kg_m3:.001},9000,0).loose>a.loose)
  assert.ok(driftAt({...wind,snow_kg_m3:.001},9000,0).loose>a.loose)
})

test('outside the cockpit, concurrent surface observations keep their own delivery, pause and seek',()=>{
  const a=craft(),b=craft()
  for(const t of [a,b]){
    t.craft.state.time_s=3.25
    t.air.environment={wind_m_s:[0,0,0]}
  }
  const sample=airframe().sample
  a.actuators.ventral=.53
  b.pose.jets=[0,0,1]
  const before=structuredClone(a)
  sample(a,true,false,.02)
  sample(b,true,false,.02)
  sample(a,false,false,0)
  const sea=observedAt(a.air.environment.wind_m_s,3.25)
  const land=observedAt(b.air.environment.wind_m_s,3.25)
  assert.equal(sea,a)
  assert.equal(land,b)
  assert.equal(impingement(sea,5,0).length,4)
  assert.equal(impingement(land,5,0).length,2)
  assert.equal(observedAt([0,0,0],3.25),undefined)
  assert.equal(observedAt(a.air.environment.wind_m_s,1),undefined)
  assert.deepEqual(a,before)
})

test('submerged lift pushes up above each motor on departure without projecting through a dry bank',()=>{
  const t=craft()
  t.actuators.ventral=.8
  t.actuators.vanes=[.2,-.14]
  t.air.environment={water:true}
  t.air.ditching={draft_m:1.4}
  const immersed=impingement(t,1.3,0)
  const exits=impingement(t,2.65,0)
  assert.equal(immersed.length,4)
  for(const [i,hit] of immersed.entries()){
    close(hit.east,exits[i].east)
    close(hit.south,exits[i].south)
    close(hit.force/exits[i].force,10.3/(10.3+1.35))
    assert.ok(hit.radius>exits[i].radius)
  }
  t.air.environment.water=false
  assert.deepEqual(impingement(t,1.3,0),[])
})
