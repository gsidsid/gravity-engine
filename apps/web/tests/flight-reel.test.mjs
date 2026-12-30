import test from 'node:test'
import assert from 'node:assert/strict'
import { difference, matchReels, timeline } from '../scripts/flight-reel.mjs'

function recording() {
  const path = [0, .033, .120, .155].map(seconds => ({ seconds }))
  return {
    params:{ paceVisual:true, reel:true, align:true, realtime:false },
    start:{ backend:'webgpu', mission:'forest' }, summary:{ errors:[] }, done:true, path,
    frames:path.map(({seconds},i) => ({
      at:i, frameBeganMs:300+i*65, sim:seconds, level:2, animation:seconds, phase:i,
      fov:.73, jitter:[.005,.002], eye:[1,2,3], view:[0,0,1], projection:[1,1,0],
      motionDetail:{ speed:320-i, tier:2, preparing:1 }
    }))
  }
}

test('matched poses play in simulation time even when capture stalls', () => {
  const a=recording(), b=recording()
  b.frames[3].frameBeganMs+=640
  const rows=matchReels(a,b)
  assert.deepEqual(timeline(rows,30),[0,1,1,2,2,3])
  assert.equal(rows[2].speed,318)
  assert.equal(rows[2].preparing,1)
  assert.throws(()=>timeline([{sim:0},{sim:0}],30))
})

test('comparison rejects drift, missing images and cadence samples', () => {
  const a=recording()
  for (const change of [
    d=>d.frames[1].view[2]++, d=>d.frames[1].eye[0]++, d=>d.frames[3].phase++,
    d=>d.frames[0].jitter[0]++, d=>d.frames[3].level++, d=>d.frames.shift(),
    d=>d.params.realtime=true, d=>d.summary.errors.push('Incomplete motion reel'),
    d=>d.start.mission='dune', d=>d.path[1].seconds=.034
  ]) {
    const b=recording()
    change(b)
    assert.throws(()=>matchReels(a,b))
  }
})

test('retain a high contrast pop at a partial edge tile against a large unchanged field', () => {
  const a=Buffer.alloc(513*97*3), b=Buffer.from(a)
  b.fill(255,b.length-3)
  const result=difference(a,b,513)
  assert(result.rgb<.01)
  assert.equal(result.peak,255)
  assert.equal(result.large,1/(513*97))
  assert.deepEqual(difference(a,a,513),{rgb:0,peak:0,large:0})
})
