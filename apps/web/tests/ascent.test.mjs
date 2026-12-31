import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {initSync,sandbox} from '../src/pkg/gravity.js'
import {ballistic,coastFor,insertion} from '../src/sandbox/orbital/ascent.ts'
import {globe,older} from '../src/sandbox/simulation/body.ts'
import {add,direction,dot,mag,scale,sub,unit} from '../src/sandbox/simulation/frames.ts'
import {projectArc} from '../src/sandbox/orbital/project.ts'
import {latest} from '../src/sandbox/orbital/elements.ts'
import {limits} from '../src/sandbox/orbital/controls.ts'

initSync({module:readFileSync(new URL('../src/pkg/gravity_bg.wasm',import.meta.url))})
const state=(height,up,speed,b=globe)=>({
  position_m:[b.radius_m+height,0,0],velocity_m_s:[up,speed,0],time_s:0,fuel_kg:9500
})
const fly=(state,step_s,b=globe)=>JSON.parse(sandbox(JSON.stringify({
  drive:'kestrel',globe:b===globe,state,step_s,dry_kg:10800,throttle:0,aim:'prograde',samples:0
})))
const near=(a,b,eps=1e-5)=>assert(Math.abs(a-b)<eps,`${a} vs ${b}, tolerance ${eps}`)
function sample(s,b=globe){
  return {craft:fly(s,0,b),setup:{pod:'tanker',vehicle:'kestrel',globe:b===globe||undefined}}
}

test('radial, tiny, inclined and descending hops agree with independent unpowered WASM motion through impact',()=>{
  for(const body of [globe,older]){
    for(const [height,vertical,tangent] of [[.4,.5,220],[36,42,0],[110,10,370],[100,0,0],[700,-41,215],[5750,740,1500],[18100,-1200,900]]){
      const start=state(height,vertical,tangent,body)
      // Make the ground and the motion non-axial, preserving energy.
      const r=start.position_m[0]
      start.position_m=[.8*r,.6*r,0]
      start.velocity_m_s=[.8*vertical,.6*vertical,tangent]
      const coast=ballistic(start,body)
      assert(coast?.impact)
      assert.deepEqual(coast.path[0],start.position_m)
      assert.equal(coast.times[0],0)
      assert(coast.heights.every(h=>h>=-1e-4))
      assert(coast.times.every((s,i)=>i===0||s>coast.times[i-1]))
      for(const i of [12,48,83]){
        const truth=fly(start,coast.times[i],body)
        near(mag(sub(coast.path[i],truth.state.position_m)),0,.05)
        assert.equal(truth.impact,false)
      }
      const truth=fly(start,coast.impact.seconds+.02,body)
      assert(truth.impact)
      near(truth.state.time_s,coast.impact.seconds,.002)
      near(mag(sub(coast.impact.point,truth.state.position_m)),0,.12)
      if(vertical>=0){
        assert(coast.apex&&coast.apex.seconds<coast.impact.seconds)
        const top=fly(start,coast.apex.seconds,body)
        near(top.altitude_m,coast.apex.altitude,.03)
        near(dot(top.state.velocity_m_s,unit(top.state.position_m)),0,.005)
      }else assert.equal(coast.apex,undefined)
    }
  }
})

test('the plotted coast terminates at local terrain plus landing gear and never issues flight commands',()=>{
  const t=sample(state(710,91,127))
  t.air={ground_m:650,support_m:5,thermal:{coating_kg:0}}
  const snapshot=structuredClone(t)
  const coast=coastFor(t)
  assert(coast.impact)
  near(coast.heights[0],55)
  near(coast.impact.altitude,655)
  assert.equal(coast,coastFor(t),'paused display reuses its coast')
  const plan=insertion(t,coast)
  assert.equal(plan.node,undefined)
  assert(plan.raise&&plan.first>0&&plan.second>0)
  assert(plan.total>plan.first)
  assert(plan.tooShort)
  assert.deepEqual(t,snapshot)
  assert.equal(coastFor({...t,air:{...t.air,landed:true}}),undefined)
  const low=sample(state(40,-35,205))
  low.craft.delta_v_m_s=40
  const descending=insertion(low,coastFor(low))
  assert.equal(descending.radial,35)
  assert(descending.total>descending.available)
  assert(!Number.isFinite(descending.duration))
})

test('the two ideal burns reach the stated safe circular altitude on either body',()=>{
  for(const b of [globe,older]){
    const t=sample(state(3700,420,540,b),b),coast=coastFor(t)
    const plan=insertion(t,coast)
    assert.equal(plan.target,125000)
    const top=fly(t.craft.state,coast.apex.seconds,b).state
    const tangent=unit(top.velocity_m_s)
    const transfer=fly({...top,velocity_m_s:add(top.velocity_m_s,scale(tangent,plan.along))},0,b)
    near(transfer.apoapsis_m,plan.target,1)
    const atTop=Math.sqrt(b.mu*(2/(b.radius_m+plan.target)-
      2/(2*b.radius_m+plan.target+transfer.periapsis_m)))
    near(atTop+plan.second,Math.sqrt(b.mu/(b.radius_m+plan.target)),.002)
  }
})

test('the vacuum draft aligns to the future tangent, passes through ignition axes and needs fuel and lead time',()=>{
  const t=sample(state(150000,310,2730)),coast=coastFor(t)
  assert(coast.impact&&coast.apex.altitude>125000)
  const plan=insertion(t,coast)
  assert(plan.node&&plan.lead>0)
  const now=t.craft.state.time_s
  near(plan.node.at-now+plan.duration/2,coast.apex.seconds)
  assert(plan.node.dv.every((n,i)=>Math.abs(n)<=limits[i]))
  near(mag(plan.node.dv),plan.total)
  const start=fly(t.craft.state,plan.lead).state
  const tangent=direction(start,plan.node.dv)
  near(dot(unit(coast.apex.point),tangent),0,1e-6)
  const atApex=fly(t.craft.state,coast.apex.seconds).state
  const circular=fly({...atApex,velocity_m_s:add(atApex.velocity_m_s,scale(tangent,plan.first))},0)
  near(circular.apoapsis_m,circular.periapsis_m,.2)
  const late=sample(fly(t.craft.state,coast.apex.seconds-.1).state)
  assert.equal(insertion(late,coastFor(late)).node,undefined)
  t.craft.delta_v_m_s=0
  assert.equal(insertion(t,coast).node,undefined)
})

test('open and grazing paths stay finite, distinguish incoming impact and never close behind the planet',()=>{
  const escape=Math.sqrt(2*globe.mu/(globe.radius_m+87000))
  for(const u of [escape,escape*(1-1e-10),escape*(1+1e-10),5600]){
    for(const sign of [-1,1]){
      const coast=ballistic(state(87000,sign*u,0),globe)
      assert(coast.path.flat().every(Number.isFinite))
      assert(coast.times.every(t=>Number.isFinite(t)&&t>=0&&t<=latest+.001))
      assert.equal(!!coast.impact,sign<0)
      assert.equal(coast.apex,undefined)
    }
  }
  const speed=Math.sqrt(globe.mu/(globe.radius_m+90000))
  const low=ballistic(state(90000,0,speed),globe)
  assert.equal(low.impact,undefined)
  assert(low.heights.every(h=>Math.abs(h-90000)<1e-7))
})

test('orbit picking measures perspective from the ship-centred viewing direction',()=>{
  const r=older.radius_m,eye=[r+300000,700000,0]
  const path=[[r+300000,0,0],[r+380000,-112000,0]]
  const [[a,b]]=projectArc(path,()=>({x:50,y:50,z:.5}),eye,[0,1,0])
  near(a.depth,700000)
  near(b.depth,812000)
})
