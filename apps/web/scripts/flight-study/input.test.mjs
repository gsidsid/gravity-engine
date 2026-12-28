import assert from 'node:assert/strict'
import test from 'node:test'
import { inputSummary } from './input.mjs'

const frame={eye:[0,0,0],nose:[0,0,1],matrix:[0,1],fov:.7,level:2,dest:2,alpha:1,at:10,checks:1}
const event={kind:'pointermove',label:'dragLeft',at:13,stamp:11,index:1,dest:2}

test('sensor input and a matrix-only change are not a new submitted optical view',()=>{
  const a={...frame,label:event.label,alpha:1.2,at:19}
  const b={...a,matrix:[1,0],at:25}
  const c={...b,nose:[1,0,0],at:32}
  const {samples:[s]}=inputSummary({events:[event],frames:[frame,a,b,c]})
  assert.equal(s.queueMs,2)
  assert.deepEqual(s.rotation,{frame:1,ms:6})
  assert.deepEqual(s.first,{frame:3,ms:19})
  assert.equal(s.end.angle,90)
})

test('opposite coasting motion cannot satisfy wheel response, even with a new destination',()=>{
  const action={...event,kind:'wheel',dy:-80,label:'wheel1'}
  const a={...frame,label:'wheel1',level:2.1,dest:1.9,eye:[0,0,1],matrix:[1,2],at:20}
  const b={...a,level:1.98,eye:[0,0,-1],matrix:[1,3],at:30}
  const events=[action,{...action,at:14}]
  const frozen=inputSummary({events,frames:[frame,a]})
  assert.equal(frozen.samples[0].wheel,null)
  const {samples:[s]}=inputSummary({events,frames:[frame,a,b]})
  assert.equal(s.groups,1)
  assert.equal(s.intent.frame,1)
  assert.deepEqual(s.wheel,{frame:2,ms:17})
})

test('measures drift independently of hidden cockpit rotation',()=>{
  const start={...frame,label:'home'}
  const stationary={...frame,label:'cabindrag',alpha:2,at:30}
  const returning={...frame,label:'trackAfterCabin',nose:[1,0,0],at:40}
  const {samples:[s],carryDegrees}=inputSummary({events:[{...event,label:'cabindrag'}],frames:[start,stationary,returning]})
  assert.equal(s.first,null)
  assert.equal(s.rotation.frame,1)
  assert.equal(carryDegrees,90)
})
