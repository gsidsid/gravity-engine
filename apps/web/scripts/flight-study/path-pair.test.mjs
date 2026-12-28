import test from 'node:test'
import assert from 'node:assert/strict'
import {pairScript,checkPairs} from './path-pair.mjs'
import {stageDifference,identical} from './path-pair-page.mjs'

test('one shared flight includes separate histories and a byte-verified control',()=>{
  const script=pairScript({width:320,height:180,grid:4})
  assert.doesNotThrow(()=>new Function(script))
  assert.ok(script.includes('controls=[2,grid]'))
  const a=new Float32Array(8),b=new Float32Array(8)
  identical(a,b,'resolve')
  b[5]=-0
  assert.throws(()=>identical(a,b,'resolve'),/mismatch resolve word 5/)
  assert.throws(()=>identical(a,new Uint8Array(32),'resolve'),/format/)
  b[5]=NaN
  assert.throws(()=>stageDifference(a,b,2,1,new Uint8Array(8)),/Non-finite/)
})

test('pass deltas retain material classes, alpha and narrow border strips',()=>{
  const w=17,h=17,n=w*h*4,a=new Uint8Array(n),b=new Uint8Array(n),tags=new Uint8Array(n)
  b.set([255,0,0,255],n-4)
  tags[n-1]=9
  tags[3]=3
  const s=stageDifference(a,b,w,h,tags,true)
  assert.equal(s.alpha,1)
  assert.equal(s.changed,1)
  assert.equal(s.classes.ship.changed,1)
  assert.equal(s.classes.vegetation.pixels,1)
  assert.equal(s.classes.skyOrForward.pixels,w*h-2)
  assert.deepEqual(s.hot,{x:16,y:16,mae:1/3})
  assert.equal(s.mae,(1/3)/(w*h))
  const f=new Float32Array(n)
  f[n-4]=2
  assert.equal(stageDifference(new Float32Array(n),f,w,h,tags).peak,2/3)
})

test('paired validation rejects missing check, shifted phase, omitted stage and no-op trial',()=>{
  const options={steps:4,grid:3,width:320,height:180}
  const frames=Array.from({length:5},(_,index)=>({index,count:64+index,render:[320,180],output:[320,180],
    active:true,whole:true,tiles:{covered:true}}))
  const log={done:true,timed:false,syncPhase:true,errors:[],frames}
  const sample=()=>({peak:.2,mae:.005,hot:{mae:.1},alpha:0,changed:500,classes:{solid:{pixels:320*180}}})
  const rows=frames.map(({index,count})=>({index,count,warm:32+index,depthChecks:2,
    calls:{trace:1,gather:1,smooth:4,shade:1,resolve:1,shrink:6,grow:5,meter:1,film:1},
    shade:sample(),resolve:sample(),film:sample()}))
  assert.equal(checkPairs(log,rows,options).film.peak,.2)
  for(const change of [
    r=>r[1].depthChecks--,r=>r[1].count++,r=>r[0].warm=12,r=>r[3].resolve.alpha++,
    r=>r[1].calls.gather--,r=>r[2].calls.smooth--,r=>r[4].film.classes.solid.pixels--,
    r=>r.forEach(f=>f.film.changed=0)
  ]){
    const next=structuredClone(rows)
    change(next)
    assert.throws(()=>checkPairs(log,next,options))
  }
  assert.throws(()=>checkPairs(log,rows,{...options,grid:2}),/No-op/)
})
