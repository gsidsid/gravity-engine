import { strict as assert } from 'node:assert'
import test from 'node:test'
import { Quaternion as Q, Vector3 as V } from '@babylonjs/core/Maths/math.vector.js'
import { contacts, selectors, indications, flightEnvelope, switchForKey } from '../src/sandbox/flightdeck/selectors.ts'
import { installed, flightActive } from '../src/sandbox/flightdeck/regulation.ts'
import { flightMonitor } from '../src/sandbox/avionics/alerts.ts'
import { rejectionText } from '../src/sandbox/avionics/rejection.ts'
import { headLook, turnEye, controlProjection, canReachOverhead } from '../src/sandbox/cockpit/glance.ts'
import { overhead, pilotRegions } from '../src/sandbox/cockpit/regions.ts'

const fixture=()=>({
  setup:{vehicle:'kestrel',pod:'survey'},
  craft:{altitude_m:340,state:{time_s:0,fuel_kg:1350}},
  air:{vertical_m_s:0,horizontal_m_s:0,ground_m:40,support_m:4},
  pose:{rcs_kg:100},systems:installed('kestrel',true,true)
})
const near=(x,y,epsilon=1e-7)=>assert.ok(Math.abs(x-y)<epsilon,x+' vs '+y)

test('the cockpit and HUD report actual extension independently of the command, reversal and down-lock',()=>{
  const t=fixture()
  const gear=()=>indications(t).down
  assert.equal(gear().status,'Down')
  t.systems.switches.down=false
  assert.deepEqual(gear(),{selected:false,status:'↑ 100%',lamp:'wait',disabled:false})
  t.systems.gear=.46
  assert.equal(gear().status,'↑ 46%')
  t.systems.switches.down=true
  assert.equal(gear().status,'↓ 46%')
  t.systems.gear=1
  t.craft.altitude_m=44.5
  assert.deepEqual(gear(),{selected:true,status:'Locked',lamp:'on',disabled:true})
  t.air.landed=true
  assert.equal(indications(t).hold.status,'Armed')
  assert.equal(indications(t).lights.disabled,false)
  t.systems.switches.lights=false
  assert.equal(indications(t).lights.lamp,'off')
  t.setup.vehicle=undefined
  assert.equal(gear().disabled,true)
  assert.equal(gear().status,'N/A')
})

test('level and hold distinguish automatic entry, manual disarm, guidance, climb and inadequate thrust',()=>{
  const t=fixture()
  const s=t.systems
  assert.equal(indications(t).level.status,'Active')
  assert.equal(indications(t,'program').hold.status,'Armed')
  assert.equal(indications(t,'approach').hold.status,'Auto')
  s.vertical=1
  assert.equal(indications(t).hold.status,'Climb')
  s.limited=true
  assert.equal(indications(t).hold.status,'Limit')
  t.craft.state.fuel_kg=0
  assert.equal(indications(t).hold.status,'No lift')
  s.active=flightActive('auto','kestrel',t.craft.altitude_m,495,false)
  assert.equal(indications(t).hold.status,'Armed')
  assert.match(flightEnvelope(t),/22 km and 395 m\/s/)
  s.switches.level=false
  assert.equal(indications(t).level.status,'Off')
  s.switches.mode='off'
  assert.match(flightEnvelope(t),/with J/)
  t.craft.altitude_m=130000
  assert.match(flightEnvelope(t),/120 km/)
})

test('Level shows when the lift engines are balancing the ship independently of the RCS reserve',()=>{
  const t=fixture()
  t.pose.rcs_kg=0
  t.actuators={ventral:.51,balance:[-.3,.2]}
  assert.equal(indications(t).rcs.status,'Empty')
  assert.equal(indications(t).level.status,'Lift')
  t.systems.switches.level=false
  assert.equal(indications(t).level.status,'Off')
  t.systems.switches.level=true
  t.actuators.ventral=0
  assert.notEqual(indications(t).level.status,'Lift')
})

test('RCS kg, low and depleted annunciation, veto cause and N toggle all refer to one reserve',()=>{
  const t=fixture(), monitor=flightMonitor()
  assert.deepEqual(Object.keys(indications(t)),contacts)
  assert.deepEqual(['U','O','N','B','G','L'].map(key=>switchForKey('Key'+key)),contacts)
  for (const key of 'WASDQEIJKTZXCFRMPHVY') assert.equal(switchForKey('Key'+key),undefined)
  assert.equal(selectors.rcs.key,'N')
  assert.equal(selectors.down.key,'G')
  assert.equal(selectors.lights.key,'L')
  assert.equal(selectors.brake.key,'B')
  assert.equal(indications(t).rcs.status,'100.0 kg')
  t.pose.rcs_kg=5.68
  assert.equal(indications(t).rcs.status,'5.7 kg')
  assert.equal(monitor.sample(t)[0]?.title,'RCS low')
  t.pose.rcs_kg=.03
  assert.equal(indications(t).rcs.status,'<0.1 kg')
  t.pose.rcs_kg=0
  assert.equal(monitor.sample(t)[0]?.title,'RCS depleted')
  assert.equal(indications(t).rcs.lamp,'wait')
  assert.equal(indications(t).hold.status,'Active')
  assert.equal(rejectionText({cause:'jets'}),'RCS depleted')
  t.pose.rcs_kg=45
  t.systems.switches.rcs=false
  assert.equal(indications(t).rcs.status,'Off')
  assert.equal(indications(t).brake.status,'No RCS')
  t.systems.lift=.6
  assert.equal(indications(t).brake.status,'Lift')
})

test('head travel is bounded, frame-rate independent and fades at either end without rotating the ship',()=>{
  const initial={eye:new V(3,6,8),nose:new V(1,0,0),roof:V.Up()}
  const turns=[]
  for(const hz of [20,60,144]){
    const eye=headLook()
    let turn
    for(let i=0;i<hz;i++)turn=eye.step(1,i?0:20,i?0:-30,1/hz,false)
    const rotated=turnEye(initial,turn)
    assert.equal(rotated.eye,initial.eye)
    near(rotated.nose.length(),1)
    near(rotated.roof.length(),1)
    near(V.Dot(rotated.nose,rotated.roof),0)
    assert.ok(V.Dot(initial.nose,rotated.nose)>.96)
    turns.push(rotated.nose)
    assert.ok(V.Dot(initial.nose,turnEye(initial,eye.step(1,-.07,.06,1/hz,true)).nose)>V.Dot(initial.nose,rotated.nose))
    assert.equal(eye.step(1.25,0,0,.05,false),undefined)
    assert.equal(eye.step(1,0,0,.05,false),undefined)
    eye.step(1,.1,.05,.05,true)
    assert.equal(eye.step(.5,0,0,.05,false),undefined)
    eye.step(1,.1,.05,.05,true)
    eye.clear()
    assert.equal(eye.step(1,0,0,.05,true),undefined)
  }
  near(V.Distance(turns[0],turns[1]),0)
  near(V.Distance(turns[1],turns[2]),0)
  assert.deepEqual(initial.nose.asArray(),[1,0,0])
})

test('the projected input plane agrees with independently rotated eye rays for every key and existing instrument',()=>{
  for(const [w,h] of [[1440,900],[1920,1080],[1024,768],[390,840]]){
    for(const [yaw,pitch] of [[0,0],[-.2,.14],[.12,-.16]]){
      const rotation=Q.RotationYawPitchRoll(yaw,pitch,0).conjugate()
      const offset=new V(.001,-.001,.002)
      const m=controlProjection(rotation,offset,h,1.08,overhead.depth)
      const regions=contacts.map((_,i)=>({
        left:.5-overhead.width/2+i*overhead.width/contacts.length,top:overhead.top,width:overhead.width/contacts.length,height:overhead.height
      }))
      for(const r of [...regions,...Object.values(pilotRegions)]){
        const x=(r.left+r.width/2-.5)*w,y=(r.top+r.height/2-.5)*h
        const f=h/(2*Math.tan(.54))
        const raw=new V(x/f,-y/f,-1).scale(overhead.depth).applyRotationQuaternion(rotation).add(offset)
        const d=m[3]*x+m[7]*y+m[15]
        near((m[0]*x+m[4]*y+m[12])/d,-f*raw.x/raw.z)
        near((m[1]*x+m[5]*y+m[13])/d,f*raw.y/raw.z)
      }
      if (!yaw&&!pitch)assert.equal(canReachOverhead(m,w,h),w>900)
      if (pitch<0)assert.equal(canReachOverhead(m,w,h),false)
    }
  }
})
