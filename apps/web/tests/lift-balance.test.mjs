import assert from 'node:assert/strict'
import test from 'node:test'
import { landingGeometry } from '../src/sandbox/undercarriage/layout.ts'
import { balanceLift, trimVanes } from '../src/sandbox/flightdeck/liftBalance.ts'
import { dispatch, installed, liftN } from '../src/sandbox/flightdeck/regulation.ts'
import { add, cross, mag, scale, sub } from '../src/sandbox/simulation/frames.ts'

test('four real lift outlets supply the measured moment without exceeding a valve or adding fuel', () => {
  assert.equal(balanceLift(0, liftN, [0,0], 100, 50), undefined)
  for (const fraction of [.01, .2, .44, .7, .998, 1]) {
    for (let i = 0; i < 32; i++) {
      const slope = i % 5 * .334 / 4
      const request = [slope * Math.cos(i), slope * Math.sin(i)]
      const rated = liftN * (i % 2 ? .6 : 1)
      const vertical = rated * fraction / Math.hypot(1,...request)
      const keep = trimVanes(request, vertical, rated)
      const vanes = request.map(a => a * keep)
      for (const [roll,pitch] of [[0,0], [-200,300], [2e5,-1e5], [-1e5,-3e5], [1e5,2e5]]) {
        const {balance:[f,r], torque} = balanceLift(vertical, rated, vanes, roll, pitch)
        let total = [0,0,0], moment = [0,0,0], flow = 0
        const axis = [vanes[0],1,vanes[1]]
        for (const at of landingGeometry.motors) {
          const valve = (1 + Math.sign(at[0])*f + Math.sign(at[2])*r) / 4
          const force = scale(axis, vertical * valve)
          assert.ok(valve >= -1e-12 && mag(force) <= rated / 4 + 1e-8)
          total = add(total,force)
          moment = add(moment,cross(at,force))
          flow += mag(force)
        }
        assert.ok(mag(sub(total,scale(axis,vertical))) < 1e-8)
        assert.ok(Math.abs(flow - mag(total)) < 1e-8)
        assert.ok(mag(sub(moment,torque)) < 1e-8)
        assert.ok(Math.abs(moment[0]) <= Math.abs(roll) + 1e-8)
        assert.ok(Math.abs(moment[2]) <= Math.abs(pitch) + 1e-8)
        if (roll === 0) assert.ok(mag(moment) < 1e-8)
        if (fraction === .44 && slope === 0 && roll === -200)
          assert.ok(mag(sub(moment,[roll,0,pitch])) < 1e-8)
      }
    }
  }
})

test('only Level may balance powered lift and the pilot retains each commanded axis', () => {
  const state = installed('kestrel',true,false)
  const s = state.switches
  // Nose east, roof radial, with a developing bank and pitch rate.
  const k = Math.SQRT1_2
  const request = {
    craft:{ position_m:[6371100,0,0], velocity_m_s:[0,465,0], fuel_kg:1200, time_s:0 },
    pose:{ attitude_xyzw:[k,k,0,0], omega_rad_s:[.2,0,-.12], rcs_kg:0, jets:[0,0,0] },
    altitude:100, mass:10800, air:{ground_m:0,airspeed_m_s:1}, dt:.02, vehicle:'kestrel',
    power:0, axes:[0,0,0], controls:{},
  }
  const fly = (p={}) => dispatch(state,{...request,...p})
  const level = fly().differential
  assert.ok(level.torque[0] < 0 && level.torque[2] > 0)
  assert.equal(fly({axes:[.1,0,0]}).differential.torque[0],0)
  assert.equal(fly({axes:[0,0,-.4]}).differential.torque[2],0)
  assert.equal(fly({hardware:{thrust_fraction:0}}).differential,undefined)
  assert.equal(fly({craft:{...request.craft,fuel_kg:0}}).differential,undefined)
  assert.equal(fly({controls:{inhibit:true,ventral:.4}}).differential,undefined)
  s.level = false
  assert.equal(fly().differential,undefined)
  assert.ok(fly().state.lift > 0)
  assert.equal(fly({controls:{final:[0,0]}}).differential,undefined)
  s.level = true
  s.hold = false
  assert.equal(fly().differential,undefined)
  assert.ok(fly({controls:{vertical:-1}}).differential)
})

test('steering at the collective limit reserves headroom without suppressing usable vane travel',()=>{
  const request=[.25,.2]
  const vertical=liftN/Math.hypot(1,...request)
  const keep=trimVanes(request,vertical,liftN)
  assert.ok(keep>0&&keep<1)
  const slope=request.map(x=>x*keep)
  const {balance:[f,r],torque}=balanceLift(vertical,liftN,slope,0,0)
  assert.ok(mag(torque)<1e-8)
  assert.ok((1+Math.abs(f)+Math.abs(r))*vertical*Math.hypot(1,...slope)<=liftN+1e-8)
  assert.equal(trimVanes(request,liftN,liftN),0)
})

test('a low orbit over a world without an atmosphere has no altitude or lift channel',()=>{
  const state=installed('kestrel',true,false)
  const request={
    craft:{position_m:[6371100,0,0],velocity_m_s:[0,7900,0],fuel_kg:100,time_s:0},
    pose:{attitude_xyzw:[0,0,0,1],omega_rad_s:[0,0,0],rcs_kg:100,jets:[0,0,0]},
    altitude:100,column:false,mass:10800,dt:.02,vehicle:'kestrel',power:0,axes:[0,0,0],
  }
  for(const controls of [{inhibit:true,ventral:1},{vertical:1},{final:[0,0]}]){
    const result=dispatch(state,{...request,controls})
    assert.equal(result.state.active,false)
    assert.equal(result.state.lift,0)
    assert.equal(result.differential,undefined)
  }
})
